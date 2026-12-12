import { z } from "zod";

export const roleSchema = z.enum(["teacher", "secretary", "coordination", "direction"]);
export type Role = z.infer<typeof roleSchema>;
const all = roleSchema.options;
const managers: Role[] = ["coordination", "direction"];
const office: Role[] = ["secretary", ...managers];
export const permissionMatrix = {
  "student.list": all,
  "student.view": office,
  "student.manage": office,
  "occurrence.create": ["teacher", ...managers],
  "occurrence.assist": ["teacher", ...managers],
  "occurrence.view": ["teacher", ...managers],
  "occurrence.view_all": managers,
  "occurrence.edit": ["teacher", ...managers],
  "occurrence.withdraw": ["teacher", ...managers],
  "occurrence.review": ["teacher", ...managers],
  "occurrence.manage": managers,
  "occurrence.delete": managers,
  "certificate.manage": office,
  "document.declaration": office,
  "document.occurrence": managers,
  "document.revoke": managers,
  "dashboard.view": managers,
  "metrics.record": ["teacher", ...managers],
  "metrics.export": ["direction"],
  "user.manage": ["direction"],
  "settings.manage": ["direction"],
  "audit.view": ["direction"],
  "student.export": ["direction"],
  "student.anonymize": ["direction"],
  "document.verify": all,
} satisfies Record<string, readonly Role[]>;
export type Action = keyof typeof permissionMatrix;
export const auditActions = [
  "metrics.export",
  "retention.run",
  "storage.cleanup",
  "dashboard.view",
  "class.view",
  "class.create",
  "class.update",
  "class.delete",
  "student.create",
  "student.update",
  "student.active",
  "student.transfer",
  "student.import",
  "student.import.preview",
  "auth.login",
  "auth.login_failed",
  "auth.logout",
  "auth.password_change",
  "user.create",
  "user.deactivate",
  "user.password_reset",
  "user.list",
  "occurrence.create",
  "occurrence.ai.transcribe",
  "occurrence.ai.improve",
  "occurrence.update",
  "occurrence.status",
  "occurrence.assign",
  "occurrence.note",
  "occurrence.view",
  "occurrence.edit",
  "occurrence.withdraw",
  "occurrence.duplicate.flag",
  "occurrence.duplicate.keep",
  "occurrence.duplicate.defer",
  "occurrence.manage",
  "occurrence.delete",
  "occurrence.note.create",
  "student.view",
  "student.manage",
  "student.export",
  "student.anonymize",
  "certificate.view",
  "certificate.manage",
  "certificate.create",
  "certificate.delete",
  "certificate.download",
  "document.issue",
  "document.view",
  "document.revoke",
  "settings.manage",
  "audit.view",
] as const;
export const loginSchema = z.strictObject({
  email: z.email().trim().toLowerCase().max(254),
  password: z.string().min(1).max(1024),
});
export const createUserSchema = z.strictObject({
  name: z.string().trim().min(1).max(200),
  email: z.email().trim().toLowerCase().max(254),
  role: roleSchema,
});
export const changePasswordSchema = z.strictObject({
  currentPassword: z.string().min(1).max(1024),
  newPassword: z.string().min(10).max(1024),
});
export const userIdSchema = z.strictObject({ id: z.uuid() });
export const publicUserSchema = z.strictObject({
  id: z.uuid(),
  name: z.string(),
  email: z.email(),
  role: roleSchema,
  mustChangePassword: z.boolean(),
});
export type PublicUser = z.infer<typeof publicUserSchema>;
