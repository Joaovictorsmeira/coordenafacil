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

export const statisticsQuerySchema = z
  .strictObject({
    from: z.iso.date().optional(),
    to: z.iso.date().optional(),
  })
  .refine(({ from, to }) => {
    if (!from && !to) return true;
    if (!from || !to || from > to) return false;
    return (Date.parse(to) - Date.parse(from)) / 86400000 <= 365;
  });
const countSchema = z.number().int().nonnegative();
export const statisticsSchema = z.strictObject({
  from: z.iso.date(),
  to: z.iso.date(),
  timezone: z.string(),
  asOf: z.iso.datetime(),
  occurrences: countSchema,
  certificates: countSchema,
  types: z.array(z.strictObject({ id: z.uuid(), label: z.string(), count: countSchema })),
  weekdays: z
    .array(
      z.strictObject({
        day: z.number().int().min(0).max(6),
        occurrences: countSchema,
        certificates: countSchema,
      }),
    )
    .length(7),
});
export const noticesSchema = z.strictObject({
  timezone: z.string(),
  asOf: z.iso.datetime(),
  counts: z.array(
    z.strictObject({
      kind: z.enum(["reviews", "returns", "overdue", "unassigned"]),
      count: countSchema,
    }),
  ),
  reviews: z.strictObject({
    items: z.array(dashboardItemSchema),
    total: countSchema,
    page: z.number().int().positive(),
    hasMore: z.boolean(),
  }),
});
