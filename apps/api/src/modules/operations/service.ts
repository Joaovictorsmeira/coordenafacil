import { type AuditFilters, metricInputSchema } from "@coordenafacil/shared";
import { and, desc, eq, sql } from "drizzle-orm";
import type { z } from "zod";
import { logAudit } from "../../audit/index.ts";
import type { Database } from "../../db/connection.ts";
import { auditLog, usageMetrics, users } from "../../db/schema.ts";
import { assertRolePermission, type PolicyUser } from "../../policies/index.ts";
import { schoolOptions } from "../occurrences/service.ts";

export class OperationsService {
  constructor(
    private db: Database,
    private now: () => Date = () => new Date(),
  ) {}
  async audit(actor: PolicyUser, filters: AuditFilters) {
    assertRolePermission(actor, "audit.view");
    return this.db.transaction(async (tx) => {
      const { timezone } = await schoolOptions(tx);
      const rows = await tx
        .select({
          id: auditLog.id,
          at: auditLog.at,
          actorId: auditLog.actorId,
          actorName: users.name,
          action: auditLog.action,
          entity: auditLog.entityType,
          entityId: auditLog.entityId,
        })
        .from(auditLog)
        .leftJoin(users, eq(auditLog.actorId, users.id))
        .where(
          and(
            filters.actorId ? eq(auditLog.actorId, filters.actorId) : undefined,
            filters.action ? eq(auditLog.action, filters.action) : undefined,
            filters.from
              ? sql`${auditLog.at} >= (${filters.from}::date::timestamp AT TIME ZONE ${timezone})`
              : undefined,
            filters.to
              ? sql`${auditLog.at} < ((${filters.to}::date+1)::timestamp AT TIME ZONE ${timezone})`
              : undefined,
          ),
        )
        .orderBy(desc(auditLog.at), desc(auditLog.id))
        .limit(21)
        .offset((filters.page - 1) * 20);
      const actors = await tx
        .select({ id: users.id, name: users.name })
        .from(users)
        .orderBy(users.name);
      await logAudit(tx, { actor: actor.id, action: "audit.view", entity: "audit" });
      return {
        items: rows
          .slice(0, 20)
          .map((r) => ({ ...r, id: r.id.toString(), at: r.at.toISOString() })),
        page: filters.page,
        hasMore: rows.length > 20,
        actors,
        timezone,
      };
    });
  }
  async record(actor: PolicyUser, input: z.infer<typeof metricInputSchema>) {
    assertRolePermission(actor, "metrics.record");
    const value = metricInputSchema.parse(input);
    if (actor.role === "secretary") return;
    await this.db.insert(usageMetrics).values({ ...value, role: actor.role, at: this.now() });
  }
  async metrics(actor: PolicyUser, csv = false) {
    assertRolePermission(actor, "metrics.export");
    return this.db.transaction(async (tx) => {
      await logAudit(tx, { actor: actor.id, action: "metrics.export", entity: "metrics" });
      if (csv) {
        const rows = await tx
          .select({
            event: usageMetrics.event,
            role: usageMetrics.role,
            durationMs: usageMetrics.durationMs,
            offline: usageMetrics.offline,
            at: usageMetrics.at,
          })
          .from(usageMetrics)
          .orderBy(usageMetrics.at)
          .limit(100001);
        if (rows.length > 100000) throw new Error("METRICS_EXPORT_TOO_LARGE");
        // Every cell is a server enum, boolean, timestamp or number; no free-text formula can enter.
        return [
          "event,role,duration_ms,offline,at",
          ...rows.map((r) =>
            [r.event, r.role, r.durationMs, String(r.offline), r.at.toISOString()].join(","),
          ),
        ].join("\r\n");
      }
      const groups = await tx
        .select({
          role: usageMetrics.role,
          offline: usageMetrics.offline,
          count: sql<number>`count(*)::int`,
          averageMs: sql<number>`avg(${usageMetrics.durationMs})::float8`,
        })
        .from(usageMetrics)
        .groupBy(usageMetrics.role, usageMetrics.offline);
      const count = groups.reduce((total, g) => total + g.count, 0);
      return {
        count,
        averageMs: count ? groups.reduce((sum, g) => sum + g.count * g.averageMs, 0) / count : null,
        groups,
      };
    });
  }
}
