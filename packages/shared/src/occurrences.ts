import { z } from "zod";
import { roleSchema } from "./auth.ts";

export const occurrenceStatusSchema = z.enum(["open", "in_progress", "resolved"]);
export const duplicateReasonSchema = z.literal("possible_duplicate");
export const duplicateDecisionSchema = z.strictObject({ decision: z.enum(["keep", "later"]) });
export const duplicateReviewResultSchema = z.strictObject({
  id: z.uuid(),
  reviewFlag: z.enum(["none", "possible_duplicate"]),
  withdrawn: z.boolean(),
});
export const studentSummarySchema = z.strictObject({
  id: z.uuid(),
  fullName: z.string(),
  classId: z.uuid().nullable(),
  className: z.string().nullable(),
});
export const studentLookupSchema = z.strictObject({
  students: z.array(studentSummarySchema),
  classes: z.array(z.strictObject({ id: z.uuid(), name: z.string() })),
  recentStudentIds: z.array(z.uuid()),
});
export const studentSearchSchema = z.strictObject({ q: z.string().trim().min(2).max(200) });
export const studentSearchResultsSchema = z.strictObject({
  students: z.array(studentSummarySchema).max(20),
});
export const occurrenceOptionsSchema = z.strictObject({
  types: z.array(z.strictObject({ id: z.uuid(), name: z.string() })),
  actors: z.array(z.strictObject({ id: z.uuid(), name: z.string(), role: roleSchema })),
  sigeEnabled: z.boolean(),
  timezone: z.string(),
});
const content = {
  studentId: z.uuid(),
  typeId: z.uuid(),
  occurredAt: z.iso.datetime(),
  description: z.string().trim().max(5000).default(""),
  sigeRegisteredAt: z.iso.datetime().nullable().optional(),
};
export const createOccurrenceSchema = z.strictObject({
  ...content,
  id: z.uuid().optional(),
  client_created_at: z.iso.datetime().optional(),
  newStudent: z
    .strictObject({ fullName: z.string().trim().min(1).max(200), classId: z.uuid() })
    .optional(),
});
export const editOccurrenceSchema = z.strictObject(content);
export const occurrenceIdSchema = z.strictObject({ id: z.uuid() });
export const occurrenceFiltersSchema = z
  .strictObject({
    studentId: z.uuid().optional(),
    typeId: z.uuid().optional(),
    status: occurrenceStatusSchema.optional(),
    from: z.iso.date().optional(),
    to: z.iso.date().optional(),
    authorId: z.uuid().optional(),
    assignedTo: z.uuid().optional(),
    mineReturns: z.enum(["true"]).optional(),
    page: z.coerce.number().int().min(1).max(100000).default(1),
  })
  .refine((value) => !value.from || !value.to || value.to >= value.from, {
    message: "Invalid date range",
  });
export const followUpSchema = z.strictObject({ followUpDueDate: z.iso.date().nullable() });
export const assignOccurrenceSchema = z.strictObject({
  followUpDueDate: z.iso.date().nullable().optional(),
});
export const statusChangeSchema = z.strictObject({ status: occurrenceStatusSchema });
export const occurrenceNoteSchema = z.strictObject({ text: z.string().trim().min(1).max(3000) });
export const occurrenceSettingsSchema = z.strictObject({ sigeEnabled: z.boolean() });
export const occurrenceSummarySchema = z.strictObject({
  id: z.uuid(),
  studentId: z.uuid(),
  studentName: z.string(),
  className: z.string().nullable(),
  typeId: z.uuid(),
  typeName: z.string(),
  occurredAt: z.iso.datetime(),
  description: z.string(),
  status: occurrenceStatusSchema,
  reviewFlag: z.enum(["none", "possible_duplicate"]).default("none"),
  reason: duplicateReasonSchema.optional(),
  createdBy: z.uuid(),
  authorName: z.string(),
  assignedTo: z.uuid().nullable(),
  assignedName: z.string().nullable(),
  followUpDueDate: z.iso.date().nullable(),
  sigeRegisteredAt: z.iso.datetime().nullable(),
  createdAt: z.iso.datetime(),
  updatedAt: z.iso.datetime(),
});
export const occurrenceListSchema = z.strictObject({
  items: z.array(occurrenceSummarySchema),
  hasMore: z.boolean(),
  page: z.number(),
});
export const occurrenceDetailSchema = z.strictObject({
  occurrence: occurrenceSummarySchema,
  notes: z.array(
    z.strictObject({
      id: z.uuid(),
      text: z.string(),
      authorName: z.string(),
      createdAt: z.iso.datetime(),
    }),
  ),
  events: z.array(
    z.strictObject({
      id: z.string(),
      action: z.string(),
      actorName: z.string().nullable(),
      at: z.iso.datetime(),
    }),
  ),
});
export type CreateOccurrence = z.infer<typeof createOccurrenceSchema>;
export type EditOccurrence = z.infer<typeof editOccurrenceSchema>;
export type OccurrenceFilters = z.infer<typeof occurrenceFiltersSchema>;
export type OccurrenceSummary = z.infer<typeof occurrenceSummarySchema>;
export type OccurrenceDetail = z.infer<typeof occurrenceDetailSchema>;
export type OccurrenceOptions = z.infer<typeof occurrenceOptionsSchema>;
export type StudentLookup = z.infer<typeof studentLookupSchema>;
export type StudentSummary = z.infer<typeof studentSummarySchema>;
