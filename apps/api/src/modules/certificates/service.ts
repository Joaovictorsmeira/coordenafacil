import { randomUUID } from "node:crypto";
import {
  type CertificateCreate,
  type CertificateFilters,
  certificateRecordSchema,
} from "@coordenafacil/shared";
import { and, desc, eq, isNull, sql } from "drizzle-orm";
import { logAudit } from "../../audit/index.ts";
import type { Database, DatabaseTransaction } from "../../db/connection.ts";
import {
  medicalCertificates as certificates,
  enrollments,
  files,
  schoolClasses,
  settings,
  students,
  users,
} from "../../db/schema.ts";
import { ApiError } from "../../errors.ts";
import { assertRolePermission, type PolicyUser } from "../../policies/index.ts";
import type { FileStorage } from "../../storage/file-storage.ts";
import { schoolOptions } from "../occurrences/service.ts";
import { fileHash, normalizeAttachment } from "./attachment.ts";

export class CertificateService {
  constructor(
    private db: Database,
    private storage: FileStorage,
    private now = () => new Date(),
  ) {}
  private async enabled(tx: DatabaseTransaction) {
    const [row] = await tx
      .select({ value: settings.value })
      .from(settings)
      .where(eq(settings.key, "certificate_attachment_enabled"));
    return row?.value === true;
  }
  async options(actor: PolicyUser) {
    assertRolePermission(actor, "certificate.manage");
    return this.db.transaction(async (tx) => {
      const { timezone } = await schoolOptions(tx);
      return {
        attachmentEnabled: await this.enabled(tx),
        timezone,
        today: new Intl.DateTimeFormat("en-CA", {
          timeZone: timezone,
          year: "numeric",
          month: "2-digit",
          day: "2-digit",
        }).format(this.now()),
      };
    });
  }
  async configure(actor: PolicyUser, attachmentEnabled: boolean) {
    assertRolePermission(actor, "settings.manage");
    await this.db.transaction(async (tx) => {
      await tx.execute("SELECT pg_advisory_xact_lock(48132608)");
      await tx
        .insert(settings)
        .values({ key: "certificate_attachment_enabled", value: attachmentEnabled })
        .onConflictDoUpdate({
          target: settings.key,
          set: { value: attachmentEnabled, updatedAt: this.now() },
        });
      await logAudit(tx, { actor: actor.id, action: "settings.manage", entity: "settings" });
    });
    return { attachmentEnabled };
  }
  private query(tx: DatabaseTransaction) {
    return tx
      .select({
        id: certificates.id,
        studentId: certificates.studentId,
        studentName: students.fullName,
        className: schoolClasses.name,
        startDate: certificates.startDate,
        endDate: certificates.endDate,
        notes: certificates.notes,
        hasFile: sql<boolean>`${certificates.fileId} IS NOT NULL`,
        registeredBy: certificates.registeredBy,
        registeredName: users.name,
        createdAt: certificates.createdAt,
      })
      .from(certificates)
      .innerJoin(students, eq(certificates.studentId, students.id))
      .innerJoin(users, eq(certificates.registeredBy, users.id))
      .leftJoin(
        enrollments,
        and(eq(enrollments.studentId, students.id), isNull(enrollments.endDate)),
      )
      .leftJoin(schoolClasses, eq(enrollments.classId, schoolClasses.id));
  }
  private async row(tx: DatabaseTransaction, id: string) {
    const [row] = await this.query(tx).where(
      and(eq(certificates.id, id), isNull(certificates.deletedAt)),
    );
    if (!row) throw new ApiError(404, "NOT_FOUND");
    return certificateRecordSchema.parse({ ...row, createdAt: row.createdAt.toISOString() });
  }
  async create(actor: PolicyUser, input: CertificateCreate) {
    assertRolePermission(actor, "certificate.manage");
    const raw = input.attachment
      ? Buffer.from(input.attachment.contentBase64, "base64")
      : undefined;
    const requestDigest = fileHash(
      Buffer.from(
        JSON.stringify({
          studentId: input.studentId,
          startDate: input.startDate,
          endDate: input.endDate,
          notes: input.notes,
          attachment: raw ? fileHash(raw) : null,
        }),
      ),
    );
    let uploadedKey: string | undefined;
    try {
      return await this.db.transaction(async (tx) => {
        await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtextextended(${input.id}, 8))`);
        const [existing] = await tx
          .select()
          .from(certificates)
          .where(eq(certificates.id, input.id));
        if (existing) {
          if (existing.registeredBy !== actor.id || existing.requestDigest !== requestDigest)
            throw new ApiError(409, "CERTIFICATE_CONFLICT");
          const record = await this.row(tx, input.id);
          await logAudit(tx, {
            actor: actor.id,
            action: "certificate.view",
            entity: "certificate",
            entityId: input.id,
          });
          return record;
        }
        // Share the setting lock so disabling uploads cannot race a new attachment.
        await tx.execute("SELECT pg_advisory_xact_lock_shared(48132608)");
        if (raw && !(await this.enabled(tx))) throw new ApiError(409, "FEATURE_DISABLED");
        const [student] = await tx
          .select({ id: students.id })
          .from(students)
          .where(
            and(
              eq(students.id, input.studentId),
              eq(students.active, true),
              isNull(students.anonymizedAt),
            ),
          );
        if (!student) throw new ApiError(409, "STUDENT_INACTIVE");
        let fileId: string | undefined;
        if (raw) {
          const file = await normalizeAttachment(raw);
          fileId = randomUUID();
          uploadedKey = randomUUID();
          await this.storage.put(uploadedKey, file.data, file.mime);
          await tx.insert(files).values({
            id: fileId,
            storageKey: uploadedKey,
            mime: file.mime,
            sizeBytes: file.data.length,
            sha256: fileHash(file.data),
            purpose: "certificate_attachment",
            createdBy: actor.id,
          });
        }
        await tx.insert(certificates).values({
          id: input.id,
          studentId: input.studentId,
          startDate: input.startDate,
          endDate: input.endDate,
          notes: input.notes,
          fileId: fileId ?? null,
          registeredBy: actor.id,
          requestDigest,
        });
        await logAudit(tx, {
          actor: actor.id,
          action: "certificate.create",
          entity: "certificate",
          entityId: input.id,
        });
        return this.row(tx, input.id);
      });
    } catch (error) {
      if (uploadedKey) {
        const key = uploadedKey;
        try {
          const persisted = await this.db
            .select({ id: files.id })
            .from(files)
            .where(eq(files.storageKey, key))
            .limit(1);
          if (!persisted.length) await this.storage.remove(key);
        } catch {
          // If commit status is unknown, retain the private object for reconciliation.
          // Deleting it here could destroy an attachment whose transaction committed.
        }
      }
      throw error;
    }
  }
  async list(actor: PolicyUser, filter: CertificateFilters) {
    assertRolePermission(actor, "certificate.manage");
    return this.db.transaction(async (tx) => {
      const where = and(
        isNull(certificates.deletedAt),
        filter.studentId ? eq(certificates.studentId, filter.studentId) : undefined,
        filter.classId ? eq(enrollments.classId, filter.classId) : undefined,
        filter.from ? sql`${certificates.endDate} >= ${filter.from}` : undefined,
        filter.to ? sql`${certificates.startDate} <= ${filter.to}` : undefined,
      );
      const [count] = await tx
        .select({ total: sql<number>`count(*)::int` })
        .from(certificates)
        .leftJoin(
          enrollments,
          and(eq(enrollments.studentId, certificates.studentId), isNull(enrollments.endDate)),
        )
        .where(where);
      const total = count?.total ?? 0,
        pages = Math.max(1, Math.ceil(total / 10)),
        page = Math.min(filter.page, pages);
      const rows = await this.query(tx)
        .where(where)
        .orderBy(desc(certificates.startDate), desc(certificates.createdAt), certificates.id)
        .limit(10)
        .offset((page - 1) * 10);
      await logAudit(tx, { actor: actor.id, action: "certificate.view", entity: "certificate" });
      return {
        items: rows.map(({ notes: _notes, registeredBy: _by, registeredName: _name, ...row }) => ({
          ...row,
          createdAt: row.createdAt.toISOString(),
        })),
        page,
        pages,
        total,
      };
    });
  }
  async detail(actor: PolicyUser, id: string) {
    assertRolePermission(actor, "certificate.manage");
    return this.db.transaction(async (tx) => {
      const record = await this.row(tx, id);
      await logAudit(tx, {
        actor: actor.id,
        action: "certificate.view",
        entity: "certificate",
        entityId: id,
      });
      return record;
    });
  }
  async remove(actor: PolicyUser, id: string) {
    assertRolePermission(actor, "certificate.manage");
    await this.db.transaction(async (tx) => {
      const [row] = await tx
        .select()
        .from(certificates)
        .where(eq(certificates.id, id))
        .for("update");
      if (!row) throw new ApiError(404, "NOT_FOUND");
      if (row.deletedAt) return;
      await tx
        .update(certificates)
        .set({ deletedAt: this.now(), updatedAt: this.now() })
        .where(eq(certificates.id, id));
      await logAudit(tx, {
        actor: actor.id,
        action: "certificate.delete",
        entity: "certificate",
        entityId: id,
      });
    });
  }
  async download(actor: PolicyUser, id: string) {
    assertRolePermission(actor, "certificate.manage");
    return this.db.transaction(async (tx) => {
      const [row] = await tx
        .select({
          key: files.storageKey,
          mime: files.mime,
          hash: files.sha256,
          size: files.sizeBytes,
        })
        .from(certificates)
        .innerJoin(files, eq(certificates.fileId, files.id))
        .where(and(eq(certificates.id, id), isNull(certificates.deletedAt)));
      if (!row) throw new ApiError(404, "NOT_FOUND");
      let bytes: Buffer;
      try {
        bytes = await this.storage.get(row.key);
      } catch {
        throw new ApiError(503, "FILE_STORAGE_UNAVAILABLE");
      }
      if (fileHash(bytes) !== row.hash || bytes.length !== row.size)
        throw new ApiError(503, "FILE_STORAGE_UNAVAILABLE");
      await logAudit(tx, {
        actor: actor.id,
        action: "certificate.download",
        entity: "certificate",
        entityId: id,
      });
      return { bytes, mime: row.mime };
    });
  }
}
