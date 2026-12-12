import { z } from "zod";

export const shiftSchema = z.enum(["morning", "afternoon", "evening"]);
const name = z.string().trim().min(1).max(200);
const nullableText = (max: number) => z.string().trim().max(max).nullable().default(null);
export const schoolClassInputSchema = z.strictObject({
  name: name.max(80),
  year: z.number().int().min(2000).max(2200),
  shift: shiftSchema,
});
export const schoolClassSchema = schoolClassInputSchema.extend({ id: z.uuid() });
export const schoolClassListSchema = z.strictObject({ items: z.array(schoolClassSchema) });
export const studentInputSchema = z.strictObject({
  fullName: name,
  registrationNumber: nullableText(50),
  birthDate: z.iso.date().nullable().default(null),
  guardianName: nullableText(200),
  guardianPhone: nullableText(30),
});
export const studentCreateSchema = studentInputSchema.extend({
  id: z.uuid().optional(),
  classId: z.uuid().nullable().default(null),
  startDate: z.iso.date(),
});
export const studentRecordSchema = studentInputSchema.extend({ id: z.uuid(), active: z.boolean() });
export const studentPageSize = 10;
export const studentListFiltersSchema = z.strictObject({
  q: z.string().trim().max(200).default(""),
  classId: z.union([z.uuid(), z.literal("none"), z.literal("")]).default(""),
  status: z.enum(["all", "active", "inactive"]).default("all"),
  page: z.number().int().min(1).max(100000).default(1),
});
export const studentListSchema = z.strictObject({
  items: z
    .array(
      studentRecordSchema
        .pick({ id: true, fullName: true, registrationNumber: true, active: true })
        .extend({
          classId: z.uuid().nullable(),
          className: z.string().nullable(),
          classYear: z.number().int().nullable(),
          classShift: shiftSchema.nullable(),
        }),
    )
    .max(studentPageSize),
  page: z.number().int().min(1),
  pageSize: z.literal(studentPageSize),
  total: z.number().int().min(0),
  totalPages: z.number().int().min(1),
});
export const enrollmentSchema = z.strictObject({
  id: z.uuid(),
  classId: z.uuid(),
  className: z.string(),
  startDate: z.iso.date(),
  endDate: z.iso.date().nullable(),
});
export const studentDetailSchema = z.strictObject({
  student: studentRecordSchema,
  enrollments: z.array(enrollmentSchema),
});
export const transferSchema = z.strictObject({ classId: z.uuid(), startDate: z.iso.date() });
export const activeStudentSchema = z.strictObject({ active: z.boolean() });
export const idParamsSchema = z.strictObject({ id: z.uuid() });
export const importLimits = { bytes: 1024 * 1024, rows: 1000 } as const;
export const importInputSchema = z.strictObject({
  contentBase64: z
    .string()
    .min(4)
    .max(Math.ceil(importLimits.bytes / 3) * 4)
    .regex(/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/),
  year: z.number().int().min(2000).max(2200),
  shift: shiftSchema,
  startDate: z.iso.date(),
});
export const importConfirmSchema = importInputSchema.extend({
  reviewToken: z.string().min(1).max(200),
});
export const importIssueSchema = z.strictObject({
  line: z.number().int(),
  code: z.string(),
  field: z.string().optional(),
});
export const importPreviewSchema = z.strictObject({
  encoding: z.enum(["UTF-8", "Windows-1252"]),
  rows: z.array(
    z.strictObject({
      line: z.number().int(),
      fullName: z.string(),
      registrationNumber: z.string(),
      className: z.string(),
      action: z.enum(["create", "update", "transfer"]),
    }),
  ),
  issues: z.array(importIssueSchema),
  reviewToken: z.string().nullable(),
});
export const importResultSchema = z.strictObject({ processed: z.number().int() });
export type StudentInput = z.infer<typeof studentInputSchema>;
export type StudentCreate = z.infer<typeof studentCreateSchema>;
export type StudentRecord = z.infer<typeof studentRecordSchema>;
export type StudentListFilters = z.infer<typeof studentListFiltersSchema>;
export type SchoolClassInput = z.infer<typeof schoolClassInputSchema>;
export type ImportInput = z.infer<typeof importInputSchema>;
export type ImportPreview = z.infer<typeof importPreviewSchema>;
