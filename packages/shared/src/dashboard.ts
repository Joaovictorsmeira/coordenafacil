import { z } from "zod";
import { occurrenceStatusSchema } from "./occurrences.ts";

export const dashboardKindSchema = z.enum([
  "open",
  "in_progress",
  "resolved",
  "repeated",
  "overdue",
  "unassigned",
  "certificates",
  "sige",
]);
export type DashboardKind = z.infer<typeof dashboardKindSchema>;
export const dashboardSettingsSchema = z.strictObject({
  repeatThreshold: z.number().int().min(1).max(100),
  overdueDays: z.number().int().min(1).max(365),
});
export const dashboardSchema = z.strictObject({
  settings: dashboardSettingsSchema,
  timezone: z.string(),
  asOf: z.iso.datetime(),
  counters: z.array(
    z.strictObject({ kind: dashboardKindSchema, count: z.number().int().nonnegative() }),
  ),
});
export const dashboardListQuerySchema = z.strictObject({
  kind: dashboardKindSchema,
  page: z.coerce.number().int().min(1).max(100000).default(1),
});
export const dashboardItemSchema = z.strictObject({
  id: z.uuid(),
  kind: z.enum(["occurrence", "certificate", "student"]),
  studentId: z.uuid(),
  studentName: z.string(),
  title: z.string(),
  at: z.iso.datetime(),
  status: occurrenceStatusSchema.nullable(),
  count: z.number().int().nonnegative().nullable(),
});
export const dashboardListSchema = z.strictObject({
  items: z.array(dashboardItemSchema),
  total: z.number().int().nonnegative(),
  page: z.number().int(),
  hasMore: z.boolean(),
  timezone: z.string(),
  settings: dashboardSettingsSchema,
});
export const studentTimelineSchema = dashboardListSchema.extend({ studentName: z.string() });
export const dashboardPageSchema = z.strictObject({
  page: z.coerce.number().int().min(1).max(100000).default(1),
});
export type DashboardSettings = z.infer<typeof dashboardSettingsSchema>;
export type DashboardItem = z.infer<typeof dashboardItemSchema>;
