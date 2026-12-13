import {
  type DashboardKind,
  type DashboardSettings,
  dashboardItemSchema,
  dashboardSettingsSchema,
  noticesSchema,
  statisticsQuerySchema,
  statisticsSchema,
} from "@coordenafacil/shared";
import { eq, type SQL, sql } from "drizzle-orm";
import { z } from "zod";
import { logAudit } from "../../audit/index.ts";
import type { Database } from "../../db/connection.ts";
import { settings, students } from "../../db/schema.ts";
import { ApiError } from "../../errors.ts";
import { assertRolePermission, type PolicyUser } from "../../policies/index.ts";
import type { Transaction } from "../occurrences/repository.ts";
import { schoolOptions } from "../occurrences/service.ts";

const pageSize = 20;
async function options(tx: Transaction) {
  const school = await schoolOptions(tx);
  const [stored] = await tx.select().from(settings).where(eq(settings.key, "dashboard_limits"));
  const parsed = dashboardSettingsSchema.safeParse(
    stored?.value ?? { repeatThreshold: 3, overdueDays: 7 },
  );
  if (!parsed.success) throw new ApiError(500, "INVALID_SCHOOL_SETTINGS");
  return { ...school, settings: parsed.data };
}
type Options = Awaited<ReturnType<typeof options>>;

// The exact same relation feeds the counter and its paginated drill-down.
function selection(kind: DashboardKind, config: Options, now: Date): SQL {
  const instant = now.toISOString();
  const midnight = sql`((${instant}::timestamptz AT TIME ZONE ${config.timezone})::date)`;
  if (kind === "certificates")
    return sql`
    SELECT c.id, 'certificate'::text AS kind, s.id AS "studentId", s.full_name AS "studentName",
      ''::text AS title, c.created_at AS at, NULL::text AS status, NULL::int AS count
    FROM medical_certificates c JOIN students s ON s.id = c.student_id
    WHERE c.deleted_at IS NULL AND c.created_at >= ((${midnight} - 6)::timestamp AT TIME ZONE ${config.timezone})
      AND c.created_at <= ${instant}::timestamptz`;
  if (kind === "repeated")
    return sql`
    SELECT s.id, 'student'::text AS kind, s.id AS "studentId", s.full_name AS "studentName",
      ''::text AS title, max(o.occurred_at) AS at, NULL::text AS status, count(*)::int AS count
    FROM occurrences o JOIN students s ON s.id = o.student_id
    WHERE o.deleted_at IS NULL AND o.occurred_at >= ((${midnight} - 29)::timestamp AT TIME ZONE ${config.timezone})
      AND o.occurred_at <= ${instant}::timestamptz
    GROUP BY s.id HAVING count(*) >= ${config.settings.repeatThreshold}`;
  let filter: SQL;
  switch (kind) {
    case "open":
    case "in_progress":
    case "resolved":
      filter = sql`o.status = ${kind}`;
      break;
    case "overdue":
      filter = sql`t.severity = 'serious' AND o.status <> 'resolved'
      AND o.created_at < ${instant}::timestamptz - ${config.settings.overdueDays} * interval '24 hours'`;
      break;
    case "unassigned":
      filter = sql`o.assigned_to IS NULL AND o.status <> 'resolved'`;
      break;
    case "sige":
      if (!config.sigeEnabled) throw new ApiError(400, "SIGE_DISABLED");
      filter = sql`t.severity = 'serious' AND o.sige_registered_at IS NULL`;
      break;
  }
  return sql`SELECT o.id, 'occurrence'::text AS kind, s.id AS "studentId", s.full_name AS "studentName",
    t.name AS title, o.occurred_at AS at, o.status, NULL::int AS count
    FROM occurrences o JOIN students s ON s.id = o.student_id JOIN occurrence_types t ON t.id = o.type_id
    WHERE o.deleted_at IS NULL AND ${filter}`;
}
// Raw SQL timestamps use the driver's string representation instead of Drizzle's column mapper.
const rowSchema = dashboardItemSchema.extend({ at: z.coerce.date() });
async function count(tx: Transaction, relation: SQL) {
  const rows = await tx.execute(sql`SELECT count(*)::int AS total FROM (${relation}) entries`);
  return z.object({ total: z.number().int().nonnegative() }).parse(rows[0]).total;
}
async function page(tx: Transaction, actor: PolicyUser, relation: SQL, number: number) {
  const total = await count(tx, relation);
  const rows =
    await tx.execute(sql`SELECT * FROM (${relation}) entries ORDER BY at DESC, id DESC, kind ASC
    LIMIT ${pageSize} OFFSET ${(number - 1) * pageSize}`);
  const items = rows.map((raw) => {
    const row = rowSchema.parse(raw);
    return { ...row, at: row.at.toISOString() };
  });
  for (const item of items)
    await logAudit(tx, {
      actor: actor.id,
      action:
        item.kind === "student"
          ? "student.view"
          : item.kind === "certificate"
            ? "certificate.view"
            : "occurrence.view",
      entity: item.kind,
      entityId: item.id,
    });
  return { items, total, page: number, hasMore: number * pageSize < total };
}
export class DashboardService {
  constructor(
    private db: Database,
    private now: () => Date = () => new Date(),
  ) {}
  async statistics(actor: PolicyUser, input: z.infer<typeof statisticsQuerySchema>) {
    assertRolePermission(actor, "dashboard.view");
    const query = statisticsQuerySchema.parse(input),
      now = this.now();
    return this.db.transaction(
      async (tx) => {
        const config = await options(tx);
        const [period] = await tx.execute(sql`SELECT
        coalesce(${query.from ?? null}::date, (${now.toISOString()}::timestamptz AT TIME ZONE ${config.timezone})::date - 29)::text AS "from",
        coalesce(${query.to ?? null}::date, (${now.toISOString()}::timestamptz AT TIME ZONE ${config.timezone})::date)::text AS "to"`);
        const range = z.object({ from: z.iso.date(), to: z.iso.date() }).parse(period);
        const facts = sql`SELECT o.type_id, t.name AS label,
        extract(dow FROM o.occurred_at AT TIME ZONE ${config.timezone})::int AS day
        FROM occurrences o JOIN occurrence_types t ON t.id = o.type_id
        WHERE o.deleted_at IS NULL
          AND o.occurred_at >= (${range.from}::date::timestamp AT TIME ZONE ${config.timezone})
          AND o.occurred_at < ((${range.to}::date + 1)::timestamp AT TIME ZONE ${config.timezone})
          AND o.occurred_at <= ${now.toISOString()}::timestamptz`;
        const types = await tx.execute(
          sql`SELECT type_id AS id, label, count(*)::int AS count FROM (${facts}) facts GROUP BY type_id, label ORDER BY count DESC, label ASC, type_id ASC`,
        );
        const weekdays = await tx.execute(sql`WITH days AS (SELECT generate_series(0, 6) AS day),
        facts AS (${facts}),
        occurrence_days AS (SELECT day, count(*)::int AS total FROM facts GROUP BY day),
        certificate_days AS (
          SELECT extract(dow FROM start_date)::int AS day, count(*)::int AS total FROM medical_certificates
          WHERE deleted_at IS NULL AND start_date BETWEEN ${range.from}::date AND ${range.to}::date
            AND created_at <= ${now.toISOString()}::timestamptz
          GROUP BY day)
        SELECT days.day, coalesce(o.total,0)::int AS occurrences, coalesce(c.total,0)::int AS certificates
        FROM days LEFT JOIN occurrence_days o USING(day) LEFT JOIN certificate_days c USING(day) ORDER BY day`);
        const days = z
          .array(z.object({ day: z.number(), occurrences: z.number(), certificates: z.number() }))
          .parse(weekdays);
        await logAudit(tx, { actor: actor.id, action: "dashboard.view", entity: "dashboard" });
        return statisticsSchema.parse({
          ...range,
          timezone: config.timezone,
          asOf: now.toISOString(),
          types,
          weekdays: days,
          occurrences: days.reduce((sum, day) => sum + day.occurrences, 0),
          certificates: days.reduce((sum, day) => sum + day.certificates, 0),
        });
      },
      { isolationLevel: "repeatable read" },
    );
  }
  async notices(actor: PolicyUser, number: number) {
    assertRolePermission(actor, "occurrence.view");
    const now = this.now();
    return this.db.transaction(
      async (tx) => {
        const config = await options(tx);
        // Teachers receive only their own review records, including resolved ones awaiting a decision.
        const reviews = await page(
          tx,
          actor,
          sql`SELECT o.id, 'occurrence'::text AS kind, s.id AS "studentId", s.full_name AS "studentName",
        t.name AS title, o.occurred_at AS at, o.status, NULL::int AS count
        FROM occurrences o JOIN students s ON s.id = o.student_id JOIN occurrence_types t ON t.id = o.type_id
        WHERE o.deleted_at IS NULL AND o.created_by = ${actor.id} AND o.review_flag = 'possible_duplicate'`,
          number,
        );
        const counts: { kind: "reviews" | "returns" | "overdue" | "unassigned"; count: number }[] =
          [{ kind: "reviews", count: reviews.total }];
        if (actor.role === "direction" || actor.role === "coordination") {
          counts.push({
            kind: "returns",
            count: await count(
              tx,
              sql`SELECT id FROM occurrences
          WHERE deleted_at IS NULL AND status <> 'resolved' AND assigned_to = ${actor.id}
          AND follow_up_due_date <= (${now.toISOString()}::timestamptz AT TIME ZONE ${config.timezone})::date`,
            ),
          });
          for (const kind of ["overdue", "unassigned"] as const)
            counts.push({ kind, count: await count(tx, selection(kind, config, now)) });
        }
        await logAudit(tx, { actor: actor.id, action: "occurrence.view", entity: "occurrence" });
        return noticesSchema.parse({
          timezone: config.timezone,
          asOf: now.toISOString(),
          counts,
          reviews,
        });
      },
      { isolationLevel: "repeatable read" },
    );
  }
  async summary(actor: PolicyUser) {
    assertRolePermission(actor, "dashboard.view");
    const now = this.now();
    return this.db.transaction(
      async (tx) => {
        const config = await options(tx);
        const kinds: DashboardKind[] = [
          "open",
          "in_progress",
          "resolved",
          "repeated",
          "overdue",
          "unassigned",
          "certificates",
        ];
        if (config.sigeEnabled) kinds.push("sige");
        const counters = [];
        for (const kind of kinds)
          counters.push({ kind, count: await count(tx, selection(kind, config, now)) });
        await logAudit(tx, { actor: actor.id, action: "dashboard.view", entity: "dashboard" });
        return {
          settings: config.settings,
          timezone: config.timezone,
          asOf: now.toISOString(),
          counters,
        };
      },
      { isolationLevel: "repeatable read" },
    );
  }
  async list(actor: PolicyUser, kind: DashboardKind, number: number) {
    assertRolePermission(actor, "dashboard.view");
    const now = this.now();
    return this.db.transaction(
      async (tx) => {
        const config = await options(tx);
        const result = await page(tx, actor, selection(kind, config, now), number);
        await logAudit(tx, { actor: actor.id, action: "dashboard.view", entity: "dashboard" });
        return { ...result, timezone: config.timezone, settings: config.settings };
      },
      { isolationLevel: "repeatable read" },
    );
  }
  async configure(actor: PolicyUser, input: DashboardSettings) {
    assertRolePermission(actor, "settings.manage");
    const value = dashboardSettingsSchema.parse(input);
    return this.db.transaction(async (tx) => {
      await tx
        .insert(settings)
        .values({ key: "dashboard_limits", value })
        .onConflictDoUpdate({
          target: settings.key,
          set: { value, updatedAt: this.now() },
        });
      await logAudit(tx, { actor: actor.id, action: "settings.manage", entity: "settings" });
      return value;
    });
  }
  async timeline(actor: PolicyUser, studentId: string, number: number) {
    assertRolePermission(actor, "dashboard.view");
    return this.db.transaction(
      async (tx) => {
        const [student] = await tx
          .select({ name: students.fullName })
          .from(students)
          .where(eq(students.id, studentId));
        if (!student) throw new ApiError(404, "NOT_FOUND");
        const config = await options(tx);
        const relation = sql`
        SELECT o.id, 'occurrence'::text AS kind, s.id AS "studentId", s.full_name AS "studentName",
          t.name AS title, o.occurred_at AS at, o.status, NULL::int AS count
        FROM occurrences o JOIN students s ON s.id = o.student_id JOIN occurrence_types t ON t.id = o.type_id
        WHERE o.student_id = ${studentId} AND o.deleted_at IS NULL
        UNION ALL
        SELECT c.id, 'certificate'::text AS kind, s.id AS "studentId", s.full_name AS "studentName",
          ''::text AS title, c.created_at AS at, NULL::text AS status, NULL::int AS count
        FROM medical_certificates c JOIN students s ON s.id = c.student_id
        WHERE c.student_id = ${studentId} AND c.deleted_at IS NULL`;
        const result = await page(tx, actor, relation, number);
        await logAudit(tx, {
          actor: actor.id,
          action: "student.view",
          entity: "student",
          entityId: studentId,
        });
        return {
          ...result,
          studentName: student.name,
          timezone: config.timezone,
          settings: config.settings,
        };
      },
      { isolationLevel: "repeatable read" },
    );
  }
}
