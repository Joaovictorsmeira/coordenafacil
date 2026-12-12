import { z } from "zod";

export const documentKinds = [
  "enrollment_declaration",
  "guardian_attendance_declaration",
  "occurrence_report",
] as const;
export const documentKindSchema = z.enum(documentKinds);
export type DocumentKind = z.infer<typeof documentKindSchema>;
export const documentTitles: Record<DocumentKind, string> = {
  enrollment_declaration: "Declaração de matrícula",
  guardian_attendance_declaration: "Declaração de comparecimento do responsável",
  occurrence_report: "Relatório/Ata de ocorrência",
};
export const defaultTemplates: Record<DocumentKind, string> = {
  enrollment_declaration:
    "Declaramos, para os devidos fins, que {{aluno}}, matrícula {{matricula}}, está regularmente matriculado(a) na turma {{turma}} desta escola.",
  guardian_attendance_declaration:
    "Declaramos que {{responsavel}}, responsável por {{aluno}}, compareceu a esta escola em {{data_comparecimento}}, das {{inicio}} às {{fim}}.",
  occurrence_report:
    "Registramos a ocorrência de {{aluno}}, turma {{turma}}, em {{data_ocorrencia}}. Tipo: {{tipo}}.\n\nRelato registrado:\n{{relato}}\n\nComplemento desta Ata:\n{{complemento}}",
};
export const templateFields = [
  "aluno",
  "matricula",
  "turma",
  "responsavel",
  "data_comparecimento",
  "inicio",
  "fim",
  "data_ocorrencia",
  "tipo",
  "relato",
  "complemento",
] as const;
const templateSchema = z
  .string()
  .trim()
  .min(20)
  .max(6000)
  .refine((value) =>
    [...value.matchAll(/\{\{(.*?)\}\}/g)].every((match) =>
      (templateFields as readonly string[]).includes(match[1] ?? ""),
    ),
  );
export const schoolDocumentSettingsSchema = z.strictObject({
  name: z.string().trim().min(2).max(200),
  city: z.string().trim().min(2).max(100),
  directionName: z.string().trim().min(2).max(200),
  header: z.string().trim().max(500),
  logoBase64: z.string().max(180000).nullable().default(null),
  logo: z
    .strictObject({ id: z.uuid(), sha256: z.string().regex(/^[a-f0-9]{64}$/) })
    .nullable()
    .default(null),
  templates: z.strictObject({
    enrollment_declaration: templateSchema,
    guardian_attendance_declaration: templateSchema,
    occurrence_report: templateSchema.refine((text) => text.includes("{{relato}}")),
  }),
});
export type SchoolDocumentSettings = z.infer<typeof schoolDocumentSettingsSchema>;
const base = { id: z.uuid() };
const date = z.iso.date();
const time = z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/);
export const documentInputSchema = z.discriminatedUnion("kind", [
  z.strictObject({ ...base, kind: z.literal("enrollment_declaration"), studentId: z.uuid() }),
  z
    .strictObject({
      ...base,
      kind: z.literal("guardian_attendance_declaration"),
      studentId: z.uuid(),
      guardianName: z.string().trim().min(2).max(200),
      attendanceDate: date,
      startTime: time,
      endTime: time,
    })
    .refine((input) => input.endTime >= input.startTime),
  z.strictObject({
    ...base,
    kind: z.literal("occurrence_report"),
    occurrenceId: z.uuid(),
    additionalText: z.string().trim().max(3000).default(""),
  }),
]);
export type DocumentInput = z.infer<typeof documentInputSchema>;
export const documentSnapshotSchema = z.strictObject({
  version: z.literal(1),
  kind: documentKindSchema,
  title: z.string(),
  body: z.string().max(20000),
  school: schoolDocumentSettingsSchema.omit({ templates: true, logoBase64: true }),
  studentName: z.string(),
  issuedAt: z.iso.datetime(),
  dateText: z.string(),
  code: z.string().regex(/^[a-f0-9]{32}$/),
  verificationUrl: z.url(),
  demo: z.boolean(),
});
export type DocumentSnapshot = z.infer<typeof documentSnapshotSchema>;
export const documentPreviewSchema = z.strictObject({
  snapshot: documentSnapshotSchema,
  reviewToken: z.string(),
});
export const documentIssueSchema = z.strictObject({
  input: documentInputSchema,
  reviewToken: z.string().min(1).max(300),
});
export const documentSummarySchema = z.strictObject({
  id: z.uuid(),
  kind: documentKindSchema,
  studentName: z.string(),
  issuedAt: z.iso.datetime(),
  revokedAt: z.iso.datetime().nullable(),
});
export const documentListSchema = z.strictObject({
  items: z.array(documentSummarySchema),
  page: z.number().int(),
  pages: z.number().int(),
  total: z.number().int(),
});
export const documentVerificationSchema = z.strictObject({
  kind: documentKindSchema,
  issuedAt: z.iso.datetime(),
  schoolName: z.string(),
  status: z.enum(["valid", "revoked"]),
});
