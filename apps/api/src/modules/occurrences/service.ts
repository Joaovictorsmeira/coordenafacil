import { randomUUID } from "node:crypto";
import type { CreateOccurrence, EditOccurrence, OccurrenceFilters } from "@coordenafacil/shared";
import { and, desc, eq, isNull, ne, sql } from "drizzle-orm";
import { z } from "zod";
import { logAudit } from "../../audit/index.ts";
import type { Database } from "../../db/connection.ts";
import {
  auditLog,
  enrollments,
  occurrenceNotes,
  occurrences,
  occurrenceTypes,
  schoolClasses,
  settings,
  students,
  users,
} from "../../db/schema.ts";
import { ApiError } from "../../errors.ts";
import {
  assertPermission,
  assertRolePermission,
  occurrenceAuthorScope,
  type PolicyUser,
} from "../../policies/index.ts";
import { filtersWhere, returnsOrder, summaryQuery, type Transaction } from "./repository.ts";

const dayInZone = (now: Date, timezone: string) =>
  new Intl.DateTimeFormat("en-CA", {
    timeZone: timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
export async function schoolOptions(tx: Transaction) {
  const rows = await tx.select().from(settings);
  const timezone = z.string().safeParse(rows.find((row) => row.key === "timezone")?.value);
  const zone = timezone.success ? timezone.data : "America/Sao_Paulo";
  try {
    new Intl.DateTimeFormat("en", { timeZone: zone }).format();
  } catch {
    throw new ApiError(500, "INVALID_SCHOOL_SETTINGS");
  }
  return {
    timezone: zone,
    sigeEnabled: rows.find((row) => row.key === "sige_enabled")?.value === true,
  };
}
export class OccurrenceService {
  db: Database;
  now: () => Date;
  constructor(db: Database, now = () => new Date()) {
    this.db = db;
    this.now = now;
  }
  async options(actor: PolicyUser) {
    assertRolePermission(actor, "occurrence.view");
    return this.db.transaction(async (tx) => {
      const school = await schoolOptions(tx);
      const types = await tx
        .select({ id: occurrenceTypes.id, name: occurrenceTypes.name })
        .from(occurrenceTypes)
        .where(eq(occurrenceTypes.active, true))
        .orderBy(occurrenceTypes.name);
      const actors =
        actor.role === "teacher"
          ? []
          : await tx
              .select({ id: users.id, name: users.name, role: users.role })
              .from(users)
              .where(sql`${users.role} IN ('teacher','coordination','direction')`)
              .orderBy(users.name);
      return { ...school, types, actors };
    });
  }
  async configure(actor: PolicyUser, sigeEnabled: boolean) {
    assertRolePermission(actor, "settings.manage");
    await this.db.transaction(async (tx) => {
      await tx
        .insert(settings)
        .values({ key: "sige_enabled", value: sigeEnabled })
        .onConflictDoUpdate({
          target: settings.key,
          set: { value: sigeEnabled, updatedAt: this.now() },
        });
      await logAudit(tx, { actor: actor.id, action: "settings.manage", entity: "settings" });
    });
    return { sigeEnabled };
  }
  private async row(
    tx: Transaction,
    id: string,
    actor: PolicyUser,
    action: "occurrence.view" | "occurrence.edit" | "occurrence.manage" | "occurrence.delete",
  ) {
    assertRolePermission(actor, action);
    const [row] = await tx
      .select()
      .from(occurrences)
      .where(and(eq(occurrences.id, id), isNull(occurrences.deletedAt)))
      .for("update");
    if (!row) throw new ApiError(404, "OCCURRENCE_NOT_FOUND");
    assertPermission(actor, action, row, this.now());
    return row;
  }
  private async validateContent(
    tx: Transaction,
    input: EditOccurrence,
    previous?: { studentId: string; typeId: string },
  ) {
    const [student] = await tx
      .select({ id: students.id })
      .from(students)
      .where(
        and(
          eq(students.id, input.studentId),
          input.studentId === previous?.studentId ? undefined : eq(students.active, true),
        ),
      );
    const [type] = await tx
      .select({ id: occurrenceTypes.id })
      .from(occurrenceTypes)
      .where(
        and(
          eq(occurrenceTypes.id, input.typeId),
          input.typeId === previous?.typeId ? undefined : eq(occurrenceTypes.active, true),
        ),
      );
    if (!student || !type) throw new ApiError(400, "INVALID_OCCURRENCE_REFERENCE");
    const school = await schoolOptions(tx);
    if (input.sigeRegisteredAt && !school.sigeEnabled) throw new ApiError(400, "SIGE_DISABLED");
  }
  async create(
    actor: PolicyUser,
    input: CreateOccurrence,
    origin: "online" | "offline_sync" = "online",
  ) {
    assertRolePermission(actor, "occurrence.create");
    if (input.newStudent) assertRolePermission(actor, "student.manage");
    const id = input.id ?? randomUUID();
    return this.db.transaction(async (tx) => {
      await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtext(${id}))`);
      const [existing] = await tx.select().from(occurrences).where(eq(occurrences.id, id));
      if (existing) {
        if (input.newStudent) {
          const [student] = await tx
            .select({ fullName: students.fullName })
            .from(students)
            .where(eq(students.id, input.studentId));
          const [enrollment] = await tx
            .select({ id: enrollments.id })
            .from(enrollments)
            .where(
              and(
                eq(enrollments.studentId, input.studentId),
                eq(enrollments.classId, input.newStudent.classId),
              ),
            )
            .limit(1);
          if (student?.fullName !== input.newStudent.fullName || !enrollment)
            throw new ApiError(409, "OCCURRENCE_ID_CONFLICT");
        }
        const same =
          existing.createdBy === actor.id &&
          existing.studentId === input.studentId &&
          existing.typeId === input.typeId &&
          existing.occurredAt.toISOString() === new Date(input.occurredAt).toISOString() &&
          existing.description === input.description &&
          (existing.clientCreatedAt?.toISOString() ?? null) ===
            (input.client_created_at ? new Date(input.client_created_at).toISOString() : null) &&
          (existing.sigeRegisteredAt?.toISOString() ?? null) ===
            (input.sigeRegisteredAt ? new Date(input.sigeRegisteredAt).toISOString() : null);
        if (!same || existing.deletedAt) throw new ApiError(409, "OCCURRENCE_ID_CONFLICT");
        await logAudit(tx, {
          actor: actor.id,
          action: "occurrence.view",
          entity: "occurrence",
          entityId: id,
        });
        const [summary] = await summaryQuery(tx).where(eq(occurrences.id, id));
        return summary;
      }
      if (input.newStudent) {
        // Share the management lock: a retry must never create another student or enrollment.
        await tx.execute("SELECT pg_advisory_xact_lock(48132606)");
        const [existingStudent] = await tx
          .select({ id: students.id })
          .from(students)
          .where(eq(students.id, input.studentId));
        if (existingStudent) throw new ApiError(409, "STUDENT_ID_CONFLICT");
        const [schoolClass] = await tx
          .select({ id: schoolClasses.id })
          .from(schoolClasses)
          .where(eq(schoolClasses.id, input.newStudent.classId));
        if (!schoolClass) throw new ApiError(400, "INVALID_OCCURRENCE_REFERENCE");
        const { timezone } = await schoolOptions(tx);
        await tx
          .insert(students)
          .values({ id: input.studentId, fullName: input.newStudent.fullName });
        await tx.insert(enrollments).values({
          studentId: input.studentId,
          classId: schoolClass.id,
          startDate: dayInZone(this.now(), timezone),
        });
        await logAudit(tx, {
          actor: actor.id,
          action: "student.create",
          entity: "student",
          entityId: input.studentId,
        });
        await logAudit(tx, {
          actor: actor.id,
          action: "student.transfer",
          entity: "student",
          entityId: input.studentId,
        });
      }
      await this.validateContent(tx, input);
      const { timezone } = await schoolOptions(tx);
      const day = dayInZone(new Date(input.occurredAt), timezone);
      // Serialize different UUIDs for the same student/day, including separate sync batches.
      // PostgreSQL UUID equality ignores case, so the lock key must also ignore it.
      await tx.execute(
        sql`SELECT pg_advisory_xact_lock(hashtextextended(${`${input.studentId.toLowerCase()}:${day}`}, 10))`,
      );
      const matched = await tx
        .update(occurrences)
        .set({ reviewFlag: "possible_duplicate" })
        .where(
          and(
            eq(occurrences.studentId, input.studentId),
            ne(occurrences.createdBy, actor.id),
            isNull(occurrences.deletedAt),
            sql`${occurrences.occurredAt} >= (${day}::date::timestamp AT TIME ZONE ${timezone})`,
            sql`${occurrences.occurredAt} < ((${day}::date+1)::timestamp AT TIME ZONE ${timezone})`,
          ),
        )
        .returning({ id: occurrences.id });
      await tx.insert(occurrences).values({
        id,
        studentId: input.studentId,
        typeId: input.typeId,
        description: input.description,
        occurredAt: new Date(input.occurredAt),
        createdBy: actor.id,
        clientCreatedAt: input.client_created_at ? new Date(input.client_created_at) : null,
        origin,
        reviewFlag: matched.length ? "possible_duplicate" : "none",
        sigeRegisteredAt: input.sigeRegisteredAt ? new Date(input.sigeRegisteredAt) : null,
        createdAt: this.now(),
        updatedAt: this.now(),
      });
      await logAudit(tx, {
        actor: actor.id,
        action: "occurrence.create",
        entity: "occurrence",
        entityId: id,
      });
      if (matched.length) {
        for (const flaggedId of [...matched.map((row) => row.id), id])
          await logAudit(tx, {
            actor: actor.id,
            action: "occurrence.duplicate.flag",
            entity: "occurrence",
            entityId: flaggedId,
          });
      }
      const [summary] = await summaryQuery(tx).where(eq(occurrences.id, id));
      return summary;
    });
  }
  async list(actor: PolicyUser, filters: OccurrenceFilters) {
    const scope = occurrenceAuthorScope(actor);
    if (filters.mineReturns) assertRolePermission(actor, "occurrence.manage");
    return this.db.transaction(async (tx) => {
      const school = await schoolOptions(tx);
      const where = filtersWhere(filters, scope, actor.id, school.timezone);
      const order = filters.mineReturns
        ? returnsOrder(dayInZone(this.now(), school.timezone))
        : [desc(occurrences.occurredAt), desc(occurrences.id)];
      const rows = await summaryQuery(tx)
        .where(where)
        .orderBy(...order)
        .limit(51)
        .offset((filters.page - 1) * 50);
      const items = rows.slice(0, 50);
      for (const row of items)
        await logAudit(tx, {
          actor: actor.id,
          action: "occurrence.view",
          entity: "occurrence",
          entityId: row.id,
        });
      return { items, hasMore: rows.length > 50, page: filters.page };
    });
  }
  async detail(actor: PolicyUser, id: string) {
    return this.db.transaction(async (tx) => {
      await this.row(tx, id, actor, "occurrence.view");
      const [occurrence] = await summaryQuery(tx).where(eq(occurrences.id, id));
      const notes = await tx
        .select({
          id: occurrenceNotes.id,
          text: occurrenceNotes.text,
          createdAt: occurrenceNotes.createdAt,
          authorName: users.name,
        })
        .from(occurrenceNotes)
        .innerJoin(users, eq(users.id, occurrenceNotes.authorId))
        .where(eq(occurrenceNotes.occurrenceId, id))
        .orderBy(occurrenceNotes.createdAt, occurrenceNotes.id);
      const events = await tx
        .select({
          id: auditLog.id,
          action: auditLog.action,
          at: auditLog.at,
          actorName: users.name,
        })
        .from(auditLog)
        .leftJoin(users, eq(users.id, auditLog.actorId))
        .where(
          and(
            eq(auditLog.entityType, "occurrence"),
            eq(auditLog.entityId, id),
            ne(auditLog.action, "occurrence.view"),
            actor.role === "teacher" ? ne(auditLog.action, "occurrence.duplicate.flag") : undefined,
          ),
        )
        .orderBy(auditLog.at, auditLog.id);
      await logAudit(tx, {
        actor: actor.id,
        action: "occurrence.view",
        entity: "occurrence",
        entityId: id,
      });
      return {
        occurrence,
        notes,
        events: events.map((event) => ({ ...event, id: event.id.toString() })),
      };
    });
  }
  async edit(actor: PolicyUser, id: string, input: EditOccurrence) {
    return this.db.transaction(async (tx) => {
      const previous = await this.row(tx, id, actor, "occurrence.edit");
      await this.validateContent(tx, input, previous);
      const changes = {
        studentId: input.studentId,
        typeId: input.typeId,
        occurredAt: new Date(input.occurredAt),
        description: input.description,
        updatedAt: this.now(),
        ...(input.sigeRegisteredAt === undefined
          ? {}
          : { sigeRegisteredAt: input.sigeRegisteredAt ? new Date(input.sigeRegisteredAt) : null }),
      };
      await tx.update(occurrences).set(changes).where(eq(occurrences.id, id));
      await logAudit(tx, {
        actor: actor.id,
        action: "occurrence.update",
        entity: "occurrence",
        entityId: id,
      });
      const [summary] = await summaryQuery(tx).where(eq(occurrences.id, id));
      return summary;
    });
  }
  async status(actor: PolicyUser, id: string, status: "open" | "in_progress" | "resolved") {
    return this.db.transaction(async (tx) => {
      const row = await this.row(tx, id, actor, "occurrence.manage");
      if (row.status !== status) {
        const transitions = {
          open: ["in_progress"],
          in_progress: ["resolved"],
          resolved: ["open"],
        };
        if (!transitions[row.status].includes(status))
          throw new ApiError(409, "INVALID_STATUS_TRANSITION");
        await tx
          .update(occurrences)
          .set({ status, updatedAt: this.now() })
          .where(eq(occurrences.id, id));
        await logAudit(tx, {
          actor: actor.id,
          action: "occurrence.status",
          entity: "occurrence",
          entityId: id,
        });
      }
      return { status };
    });
  }
  async assign(actor: PolicyUser, id: string, followUpDueDate?: string | null) {
    await this.db.transaction(async (tx) => {
      const row = await this.row(tx, id, actor, "occurrence.manage");
      if (row.status === "resolved") throw new ApiError(409, "INVALID_STATUS_TRANSITION");
      await tx
        .update(occurrences)
        .set({
          assignedTo: actor.id,
          status: "in_progress",
          updatedAt: this.now(),
          ...(followUpDueDate === undefined ? {} : { followUpDueDate }),
        })
        .where(eq(occurrences.id, id));
      await logAudit(tx, {
        actor: actor.id,
        action: "occurrence.assign",
        entity: "occurrence",
        entityId: id,
      });
      if (row.status === "open")
        await logAudit(tx, {
          actor: actor.id,
          action: "occurrence.status",
          entity: "occurrence",
          entityId: id,
        });
    });
  }
  async followUp(actor: PolicyUser, id: string, followUpDueDate: string | null) {
    await this.db.transaction(async (tx) => {
      await this.row(tx, id, actor, "occurrence.manage");
      await tx
        .update(occurrences)
        .set({ followUpDueDate, updatedAt: this.now() })
        .where(eq(occurrences.id, id));
      await logAudit(tx, {
        actor: actor.id,
        action: "occurrence.update",
        entity: "occurrence",
        entityId: id,
      });
    });
  }
  async note(actor: PolicyUser, id: string, text: string) {
    await this.db.transaction(async (tx) => {
      await this.row(tx, id, actor, "occurrence.manage");
      await tx
        .insert(occurrenceNotes)
        .values({ occurrenceId: id, authorId: actor.id, text, createdAt: this.now() });
      await logAudit(tx, {
        actor: actor.id,
        action: "occurrence.note",
        entity: "occurrence",
        entityId: id,
      });
    });
  }
  async remove(actor: PolicyUser, id: string) {
    await this.db.transaction(async (tx) => {
      await this.row(tx, id, actor, "occurrence.delete");
      await tx
        .update(occurrences)
        .set({ deletedAt: this.now(), deletedReason: "deleted", updatedAt: this.now() })
        .where(eq(occurrences.id, id));
      await logAudit(tx, {
        actor: actor.id,
        action: "occurrence.delete",
        entity: "occurrence",
        entityId: id,
      });
    });
  }
  async reviewDuplicate(actor: PolicyUser, id: string, decision: "keep" | "later" | "withdraw") {
    const action = decision === "withdraw" ? "occurrence.withdraw" : "occurrence.review";
    assertRolePermission(actor, action);
    return this.db.transaction(async (tx) => {
      const [row] = await tx.select().from(occurrences).where(eq(occurrences.id, id)).for("update");
      if (!row) throw new ApiError(404, "OCCURRENCE_NOT_FOUND");
      assertPermission(actor, action, row, this.now());
      if (row.deletedAt) throw new ApiError(403, "FORBIDDEN");
      const reviewFlag = decision === "later" ? ("possible_duplicate" as const) : ("none" as const);
      if (decision !== "later")
        await tx
          .update(occurrences)
          .set({
            reviewFlag,
            updatedAt: this.now(),
            ...(decision === "withdraw"
              ? { deletedAt: this.now(), deletedReason: "withdrawn_duplicate" as const }
              : {}),
          })
          .where(eq(occurrences.id, id));
      await logAudit(tx, {
        actor: actor.id,
        entity: "occurrence",
        entityId: id,
        action:
          decision === "withdraw"
            ? "occurrence.withdraw"
            : decision === "keep"
              ? "occurrence.duplicate.keep"
              : "occurrence.duplicate.defer",
      });
      return { id, reviewFlag, withdrawn: decision === "withdraw" };
    });
  }
}
