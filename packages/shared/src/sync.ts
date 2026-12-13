import { z } from "zod";
import { certificateCreateSchema, certificateOptionsSchema } from "./certificates.ts";
import {
  createOccurrenceSchema,
  duplicateReasonSchema,
  occurrenceOptionsSchema,
  studentLookupSchema,
} from "./occurrences.ts";

export const syncLimits = { items: 10, requestBytes: 8_000_000 } as const;
export const syncKindSchema = z.enum(["occurrence", "certificate"]);
export const syncItemSchema = z.discriminatedUnion("kind", [
  z.strictObject({
    kind: z.literal("occurrence"),
    userId: z.uuid(),
    data: createOccurrenceSchema.extend({ id: z.uuidv7(), client_created_at: z.iso.datetime() }),
  }),
  z.strictObject({
    kind: z.literal("certificate"),
    userId: z.uuid(),
    data: certificateCreateSchema,
  }),
]);
export type SyncItem = z.infer<typeof syncItemSchema>;
// Validate the envelope first and each payload separately, so one invalid item cannot block others.
export const syncPushSchema = z.strictObject({
  items: z
    .array(
      z.strictObject({
        id: z.uuid(),
        kind: syncKindSchema,
        userId: z.uuid(),
        data: z.unknown(),
      }),
    )
    .min(1)
    .max(syncLimits.items),
});
export const syncResultSchema = z.strictObject({
  id: z.uuid(),
  kind: syncKindSchema,
  status: z.enum(["synced", "failed", "needs_review"]),
  code: z.string().optional(),
  reason: duplicateReasonSchema.optional(),
});
export type SyncResult = z.infer<typeof syncResultSchema>;
export const syncResponseSchema = z.strictObject({
  items: z.array(syncResultSchema).max(syncLimits.items),
});
export const offlineOccurrenceOptionsSchema = occurrenceOptionsSchema.omit({ actors: true });
export const syncBootstrapSchema = z.strictObject({
  userId: z.uuid(),
  generatedAt: z.iso.datetime(),
  students: studentLookupSchema.shape.students,
  classes: studentLookupSchema.shape.classes,
  occurrenceOptions: offlineOccurrenceOptionsSchema.optional(),
  certificateOptions: certificateOptionsSchema.optional(),
});
export type SyncBootstrap = z.infer<typeof syncBootstrapSchema>;
