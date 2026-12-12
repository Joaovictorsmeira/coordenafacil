import { createHash } from "node:crypto";
import { type RetentionSettings, retentionSettingsSchema } from "@coordenafacil/shared";
import { and, eq, inArray, isNull, sql } from "drizzle-orm";
import { logAudit } from "../../audit/index.ts";
import type { Database, DatabaseTransaction } from "../../db/connection.ts";
import {
  enrollments,
  files,
  issuedDocuments,
  medicalCertificates,
  occurrenceNotes,
  occurrences,
  settings,
  storageDeletions,
  students,
} from "../../db/schema.ts";
import { ApiError } from "../../errors.ts";
import { assertRolePermission, type PolicyUser } from "../../policies/index.ts";
import type { FileStorage } from "../../storage/file-storage.ts";
import { schoolOptions } from "../occurrences/service.ts";
import { privateDataPdf } from "./pdf.ts";

export class PrivacyService {
  constructor(
    private db: Database,
    private storage: FileStorage,
    private now: () => Date = () => new Date(),
  ) {}
  async export(actor: PolicyUser, id: string, format: "json" | "pdf") {
    assertRolePermission(actor, "student.export");
    return this.db.transaction(
      async (tx) => {
        const [student] = await tx.select().from(students).where(eq(students.id, id)).for("share");
        if (!student) throw new ApiError(404, "STUDENT_NOT_FOUND");
        const attendance = await tx.select().from(enrollments).where(eq(enrollments.studentId, id));
        const reports = await tx.select().from(occurrences).where(eq(occurrences.studentId, id));
        const notes = reports.length
          ? await tx
              .select()
              .from(occurrenceNotes)
              .where(
                inArray(
                  occurrenceNotes.occurrenceId,
                  reports.map((r) => r.id),
                ),
              )
          : [];
        const certificates = await tx
          .select()
          .from(medicalCertificates)
          .where(eq(medicalCertificates.studentId, id));
        const documents = await tx
          .select()
          .from(issuedDocuments)
          .where(eq(issuedDocuments.studentId, id));
        const attachments: { id: string; mime: string; bytes: Buffer }[] = [];
        let size = 0;
        for (const cert of certificates) {
          if (!cert.fileId) continue;
          const [file] = await tx.select().from(files).where(eq(files.id, cert.fileId));
          if (!file) throw new ApiError(503, "FILE_STORAGE_UNAVAILABLE");
          size += file.sizeBytes;
          if (size > 50 * 1024 * 1024) throw new ApiError(413, "EXPORT_TOO_LARGE");
          const bytes = await this.storage.get(file.storageKey);
          if (
            bytes.length !== file.sizeBytes ||
            createHash("sha256").update(bytes).digest("hex") !== file.sha256
          )
            throw new ApiError(503, "FILE_STORAGE_UNAVAILABLE");
          attachments.push({ id: file.id, mime: file.mime, bytes });
        }
        const data = {
          version: 1,
          exportedAt: this.now().toISOString(),
          student,
          enrollments: attendance,
          occurrences: reports,
          notes,
          certificates: certificates.map(({ requestDigest: _digest, ...r }) => r),
          documents: documents.map(({ requestDigest: _digest, ...r }) => r),
        };
        // A hard limit fails explicitly instead of returning a truncated export.
        if (Buffer.byteLength(JSON.stringify(data)) > 10 * 1024 * 1024)
          throw new ApiError(413, "EXPORT_TOO_LARGE");
        const bytes =
          format === "pdf"
            ? await privateDataPdf(data, attachments)
            : Buffer.from(
                JSON.stringify(
                  {
                    ...data,
                    attachments: attachments.map((a) => ({
                      id: a.id,
                      mime: a.mime,
                      contentBase64: a.bytes.toString("base64"),
                    })),
                  },
                  null,
                  2,
                ),
              );
        await logAudit(tx, {
          actor: actor.id,
          action: "student.export",
          entity: "student",
          entityId: id,
        });
        return bytes;
      },
      { isolationLevel: "repeatable read" },
    );
  }
  private async erase(tx: DatabaseTransaction, actor: PolicyUser, id: string) {
    const [student] = await tx.select().from(students).where(eq(students.id, id)).for("update");
    if (!student) throw new ApiError(404, "STUDENT_NOT_FOUND");
    if (student.anonymizedAt) return;
    const now = this.now();
    const records = await tx
      .select({ fileId: medicalCertificates.fileId })
      .from(medicalCertificates)
      .where(eq(medicalCertificates.studentId, id));
    const fileIds = records.flatMap((r) => (r.fileId ? [r.fileId] : []));
    const objects = fileIds.length
      ? await tx.select().from(files).where(inArray(files.id, fileIds))
      : [];
    await tx
      .update(students)
      .set({
        fullName: "Aluno anonimizado",
        registrationNumber: null,
        birthDate: null,
        guardianName: null,
        guardianPhone: null,
        active: false,
        anonymizedAt: now,
        updatedAt: now,
      })
      .where(eq(students.id, id));
    await tx
      .update(occurrenceNotes)
      .set({ text: "" })
      .where(
        inArray(
          occurrenceNotes.occurrenceId,
          tx.select({ id: occurrences.id }).from(occurrences).where(eq(occurrences.studentId, id)),
        ),
      );
    await tx
      .update(occurrences)
      .set({
        description: "",
        status: "resolved",
        assignedTo: null,
        followUpDueDate: null,
        deletedAt: sql`coalesce(${occurrences.deletedAt},${now.toISOString()}::timestamptz)`,
        deletedReason: sql`coalesce(${occurrences.deletedReason},'deleted')`,
        updatedAt: now,
      })
      .where(eq(occurrences.studentId, id));
    await tx
      .update(medicalCertificates)
      .set({
        notes: "",
        fileId: null,
        requestDigest: "",
        deletedAt: sql`coalesce(${medicalCertificates.deletedAt},${now.toISOString()}::timestamptz)`,
        updatedAt: now,
      })
      .where(eq(medicalCertificates.studentId, id));
    await tx
      .update(issuedDocuments)
      .set({
        payload: sql`jsonb_set(jsonb_set(${issuedDocuments.payload},'{body}','""'::jsonb),'{studentName}','"Aluno anonimizado"'::jsonb)`,
        requestDigest: "",
        revokedAt: sql`coalesce(${issuedDocuments.revokedAt},greatest(${now.toISOString()}::timestamptz,${issuedDocuments.issuedAt}))`,
      })
      .where(eq(issuedDocuments.studentId, id));
    await tx.delete(enrollments).where(eq(enrollments.studentId, id));
    if (objects.length) {
      await tx
        .insert(storageDeletions)
        .values(objects.map((f) => ({ key: f.storageKey })))
        .onConflictDoNothing();
      await tx.delete(files).where(inArray(files.id, fileIds));
    }
    await logAudit(tx, {
      actor: actor.id,
      action: "student.anonymize",
      entity: "student",
      entityId: id,
    });
  }
  async cleanup(actor: PolicyUser) {
    assertRolePermission(actor, "student.anonymize");
    const started = Date.now();
    // Retryable after a crash or Storage outage; the queue is committed before external deletion.
    for (const job of await this.db.select().from(storageDeletions).limit(20)) {
      try {
        await this.storage.remove(job.key);
        await this.db.transaction(async (tx) => {
          await tx.delete(storageDeletions).where(eq(storageDeletions.key, job.key));
          await logAudit(tx, { actor: actor.id, action: "storage.cleanup", entity: "certificate" });
        });
        if (Date.now() - started > 5000) break;
      } catch {
        // Stop on an outage instead of stacking one network timeout per object.
        break;
      }
    }
    const [count] = await this.db
      .select({ total: sql<number>`count(*)::int` })
      .from(storageDeletions);
    return { pendingFiles: count?.total ?? 0 };
  }
  async anonymize(actor: PolicyUser, id: string) {
    assertRolePermission(actor, "student.anonymize");
    const pendingFiles = await this.db.transaction(async (tx) => {
      await tx.execute("SELECT pg_advisory_xact_lock(48132606)");
      await this.erase(tx, actor, id);
      const [count] = await tx.select({ total: sql<number>`count(*)::int` }).from(storageDeletions);
      return count?.total ?? 0;
    });
    try {
      return { anonymized: true as const, ...(await this.cleanup(actor)) };
    } catch {
      return { anonymized: true as const, pendingFiles };
    }
  }
  async configure(actor: PolicyUser, input: RetentionSettings) {
    assertRolePermission(actor, "settings.manage");
    const value = retentionSettingsSchema.parse(input);
    return this.db.transaction(async (tx) => {
      await tx
        .insert(settings)
        .values({ key: "retention", value })
        .onConflictDoUpdate({ target: settings.key, set: { value, updatedAt: this.now() } });
      await logAudit(tx, { actor: actor.id, action: "settings.manage", entity: "settings" });
      return value;
    });
  }
  private async retention(tx: DatabaseTransaction) {
    const [row] = await tx.select().from(settings).where(eq(settings.key, "retention"));
    const value = retentionSettingsSchema.safeParse(row?.value ?? { enabled: false, days: null });
    if (!value.success) throw new ApiError(500, "INVALID_SCHOOL_SETTINGS");
    const config = value.data,
      { timezone } = await schoolOptions(tx);
    // Only inactive pupils whose entire history is older than the approved period qualify.
    const eligible =
      config.days === null
        ? []
        : await tx
            .select({ id: students.id })
            .from(students)
            .where(
              and(
                eq(students.active, false),
                isNull(students.anonymizedAt),
                sql`
      NOT EXISTS(SELECT 1 FROM occurrences WHERE student_id=${students.id} AND deleted_at IS NULL AND status<>'resolved') AND
      greatest(${students.updatedAt},
        coalesce((SELECT max(greatest(updated_at,occurred_at)) FROM occurrences WHERE student_id=${students.id}),${students.updatedAt}),
        coalesce((SELECT max(n.created_at) FROM occurrence_notes n JOIN occurrences o ON o.id=n.occurrence_id WHERE o.student_id=${students.id}),${students.updatedAt}),
        coalesce((SELECT max(greatest(updated_at,end_date::timestamp AT TIME ZONE ${timezone})) FROM medical_certificates WHERE student_id=${students.id}),${students.updatedAt}),
        coalesce((SELECT max(updated_at) FROM enrollments WHERE student_id=${students.id}),${students.updatedAt}),
        coalesce((SELECT max(issued_at) FROM issued_documents WHERE student_id=${students.id}),${students.updatedAt})
      ) < (((${this.now().toISOString()}::timestamptz AT TIME ZONE ${timezone})::date - ${config.days}::int)::timestamp AT TIME ZONE ${timezone})`,
              ),
            );
    return { config, eligible };
  }
  async preview(actor: PolicyUser) {
    assertRolePermission(actor, "student.anonymize");
    return this.db.transaction(async (tx) => {
      const { config, eligible } = await this.retention(tx);
      const [pending] = await tx
        .select({ total: sql<number>`count(*)::int` })
        .from(storageDeletions);
      await logAudit(tx, { actor: actor.id, action: "student.view", entity: "student" });
      return { settings: config, eligible: eligible.length, pendingFiles: pending?.total ?? 0 };
    });
  }
  async run(actor: PolicyUser) {
    assertRolePermission(actor, "student.anonymize");
    const processed = await this.db.transaction(async (tx) => {
      await tx.execute("SELECT pg_advisory_xact_lock(48132606)");
      const { config, eligible } = await this.retention(tx);
      if (!config.enabled) throw new ApiError(409, "RETENTION_DISABLED");
      for (const row of eligible.slice(0, 100)) await this.erase(tx, actor, row.id);
      await logAudit(tx, { actor: actor.id, action: "retention.run", entity: "settings" });
      const [count] = await tx.select({ total: sql<number>`count(*)::int` }).from(storageDeletions);
      return { processed: Math.min(100, eligible.length), pendingFiles: count?.total ?? 0 };
    });
    try {
      return { ...processed, ...(await this.cleanup(actor)) };
    } catch {
      return processed;
    }
  }
}
