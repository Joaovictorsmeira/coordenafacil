import { auditActions } from "@coordenafacil/shared";
import { z } from "zod";
import type { Database } from "../db/connection.ts";
import { auditLog } from "../db/schema.ts";

const eventSchema = z.strictObject({
  actor: z.uuid().nullable(),
  action: z.enum(auditActions),
  entity: z.enum([
    "auth",
    "user",
    "occurrence",
    "student",
    "class",
    "certificate",
    "document",
    "settings",
    "audit",
    "dashboard",
    "metrics",
  ]),
  entityId: z.uuid().nullable().default(null),
  meta: z
    .strictObject({ reason: z.enum(["invalid_credentials", "blocked"]).optional() })
    .default({}),
});
export type AuditEvent = z.input<typeof eventSchema>;
export async function logAudit(db: Pick<Database, "insert">, input: AuditEvent) {
  const event = eventSchema.parse(input);
  await db.insert(auditLog).values({
    actorId: event.actor,
    action: event.action,
    entityType: event.entity,
    entityId: event.entityId,
    meta: event.meta,
  });
}
