import {
  permissionMatrix,
  type Role,
  type SyncResult,
  syncBootstrapSchema,
  syncItemSchema,
  syncLimits,
  syncPushSchema,
} from "@coordenafacil/shared";
import type { FastifyInstance } from "fastify";
import type { Database } from "../../db/connection.ts";
import { ApiError } from "../../errors.ts";
import { authenticatedUser, requirePermission } from "../../policies/index.ts";
import type { CertificateService } from "../certificates/service.ts";
import { OccurrenceService } from "../occurrences/service.ts";
import { StudentService } from "../students/service.ts";

export const syncRoutes = [
  { method: "GET", url: "/api/sync/bootstrap", action: "student.list" },
  { method: "POST", url: "/api/sync/push", action: "student.list" },
] as const;
export function registerSyncRoutes(
  app: FastifyInstance,
  db: Database,
  certificates: CertificateService,
  now: () => Date,
) {
  const occurrences = new OccurrenceService(db, now),
    students = new StudentService(db);
  const config = { preHandler: requirePermission("student.list") };
  app.get("/api/sync/bootstrap", config, async (req) => {
    const actor = authenticatedUser(req),
      lookup = await students.lookup(actor);
    const canRegister = (permissionMatrix["occurrence.create"] as readonly Role[]).includes(
      actor.role,
    );
    const options = canRegister ? await occurrences.options(actor) : undefined;
    return syncBootstrapSchema.parse({
      userId: actor.id,
      generatedAt: now().toISOString(),
      students: lookup.students,
      classes: lookup.classes,
      ...(options
        ? {
            occurrenceOptions: {
              types: options.types,
              timezone: options.timezone,
              sigeEnabled: options.sigeEnabled,
            },
          }
        : {}),
      ...(actor.role !== "teacher"
        ? { certificateOptions: await certificates.options(actor) }
        : {}),
    });
  });
  app.post(
    "/api/sync/push",
    {
      ...config,
      bodyLimit: syncLimits.requestBytes,
      config: { rateLimit: { max: 30, timeWindow: "1 minute" } },
    },
    async (req) => {
      const actor = authenticatedUser(req),
        batch = syncPushSchema.parse(req.body);
      const items: SyncResult[] = [];
      for (const envelope of batch.items) {
        const result = { id: envelope.id, kind: envelope.kind };
        if (envelope.userId !== actor.id) {
          items.push({ ...result, status: "needs_review", code: "FORBIDDEN" });
          continue;
        }
        const parsed = syncItemSchema.safeParse({
          kind: envelope.kind,
          userId: envelope.userId,
          data: envelope.data,
        });
        if (!parsed.success || parsed.data.data.id !== envelope.id) {
          items.push({ ...result, status: "needs_review", code: "INVALID_INPUT" });
          continue;
        }
        try {
          const item = parsed.data;
          if (item.kind === "occurrence") {
            const row = await occurrences.create(actor, item.data, "offline_sync");
            items.push({
              ...result,
              status: "synced",
              ...(req.headers["x-occurrence-review"] === "1" &&
              row?.reviewFlag === "possible_duplicate"
                ? { reason: "possible_duplicate" as const }
                : {}),
            });
          } else {
            await certificates.create(actor, item.data);
            items.push({ ...result, status: "synced" });
          }
        } catch (error) {
          const retry = !(error instanceof ApiError) || error.statusCode >= 500;
          items.push({
            ...result,
            status: retry ? "failed" : "needs_review",
            code: error instanceof ApiError ? error.code : "INTERNAL_ERROR",
          });
          if (retry) app.log.error({ code: "SYNC_ITEM_FAILED" }, "Sync item failed");
        }
      }
      return { items };
    },
  );
}
