import { z } from "zod";
import { auditActions, roleSchema } from "./auth.ts";
export const retentionSettingsSchema = z
  .strictObject({
    enabled: z.boolean(),
    days: z.number().int().min(1).max(36500).nullable(),
  })
  .refine((value) => !value.enabled || value.days !== null);
export const anonymizeSchema = z.strictObject({ confirm: z.literal(true) });
export const anonymizeResultSchema = z.strictObject({
  anonymized: z.literal(true),
  pendingFiles: z.number().int().nonnegative(),
});
export const exportFormatSchema = z.strictObject({
  format: z.enum(["json", "pdf"]).default("json"),
});
export const auditFiltersSchema = z
  .strictObject({
    actorId: z.uuid().optional(),
    action: z.enum(auditActions).optional(),
    from: z.iso.date().optional(),
    to: z.iso.date().optional(),
    page: z.coerce.number().int().min(1).max(100000).default(1),
  })
  .refine((v) => !v.from || !v.to || v.from <= v.to);
export const auditListSchema = z.strictObject({
  items: z.array(
    z.strictObject({
      id: z.string(),
      at: z.iso.datetime(),
      actorId: z.uuid().nullable(),
      actorName: z.string().nullable(),
      action: z.string(),
      entity: z.string(),
      entityId: z.uuid().nullable(),
    }),
  ),
  page: z.number(),
  hasMore: z.boolean(),
  actors: z.array(z.strictObject({ id: z.uuid(), name: z.string() })),
  timezone: z.string(),
});
export const retentionPreviewSchema = z.strictObject({
  settings: retentionSettingsSchema,
  eligible: z.number().int().nonnegative(),
  pendingFiles: z.number().int().nonnegative(),
});
export const metricInputSchema = z.strictObject({
  event: z.literal("occurrence.completed"),
  durationMs: z.number().int().min(0).max(86400000),
  offline: z.boolean(),
});
export const metricSummarySchema = z.strictObject({
  count: z.number().int(),
  averageMs: z.number().nullable(),
  groups: z.array(
    z.strictObject({
      role: roleSchema,
      offline: z.boolean(),
      count: z.number().int(),
      averageMs: z.number(),
    }),
  ),
});
export type RetentionSettings = z.infer<typeof retentionSettingsSchema>;
export type AuditFilters = z.infer<typeof auditFiltersSchema>;
