import { z } from "zod";

export const certificateFileLimit = 5 * 1024 * 1024;
export const certificateAttachmentSchema = z.strictObject({
  contentBase64: z
    .string()
    .min(1)
    .max(Math.ceil(certificateFileLimit / 3) * 4)
    .regex(/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/),
});
export const certificateCreateSchema = z
  .strictObject({
    id: z.uuid(),
    studentId: z.uuid(),
    startDate: z.iso.date(),
    endDate: z.iso.date(),
    notes: z.string().trim().max(200).default(""),
    attachment: certificateAttachmentSchema.optional(),
  })
  .refine((input) => input.endDate >= input.startDate);
export type CertificateCreate = z.infer<typeof certificateCreateSchema>;
export const certificateFiltersSchema = z
  .strictObject({
    page: z.number().int().min(1).max(100000).default(1),
    studentId: z.uuid().optional(),
    classId: z.uuid().optional(),
    from: z.iso.date().optional(),
    to: z.iso.date().optional(),
  })
  .refine((input) => !input.from || !input.to || input.to >= input.from);
export type CertificateFilters = z.infer<typeof certificateFiltersSchema>;
export const certificateRecordSchema = z.strictObject({
  id: z.uuid(),
  studentId: z.uuid(),
  studentName: z.string(),
  className: z.string().nullable(),
  startDate: z.iso.date(),
  endDate: z.iso.date(),
  notes: z.string(),
  hasFile: z.boolean(),
  registeredBy: z.uuid(),
  registeredName: z.string(),
  createdAt: z.iso.datetime(),
});
export type CertificateRecord = z.infer<typeof certificateRecordSchema>;
export const certificateListSchema = z.strictObject({
  items: z.array(
    certificateRecordSchema.omit({ notes: true, registeredBy: true, registeredName: true }),
  ),
  page: z.number().int(),
  pages: z.number().int(),
  total: z.number().int(),
});
export const certificateOptionsSchema = z.strictObject({
  attachmentEnabled: z.boolean(),
  timezone: z.string(),
  today: z.iso.date(),
});
export const certificateSettingsSchema = z.strictObject({ attachmentEnabled: z.boolean() });
