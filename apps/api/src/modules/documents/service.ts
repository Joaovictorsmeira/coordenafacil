import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import {
  type DocumentInput,
  type DocumentKind,
  type DocumentSnapshot,
  defaultTemplates,
  documentSnapshotSchema,
  documentTitles,
  type SchoolDocumentSettings,
  schoolDocumentSettingsSchema,
} from "@coordenafacil/shared";
import { and, desc, eq, isNull, sql } from "drizzle-orm";
import { logAudit } from "../../audit/index.ts";
import type { Database, DatabaseTransaction } from "../../db/connection.ts";
import {
  enrollments,
  issuedDocuments,
  occurrences,
  occurrenceTypes,
  schoolClasses,
  settings,
  students,
} from "../../db/schema.ts";
import { ApiError } from "../../errors.ts";
import { assertRolePermission, type PolicyUser } from "../../policies/index.ts";
import { schoolOptions } from "../occurrences/service.ts";
import { createLogoStore, type LogoStore, logoDigest, storeLogo } from "./logo-store.ts";
import { renderDocument, sanitizeLogo } from "./pdf.ts";

const permission = (kind: DocumentKind) =>
  kind === "occurrence_report" ? "document.occurrence" : "document.declaration";
const digest = (value: unknown) => createHash("sha256").update(JSON.stringify(value)).digest("hex");
const defaults: SchoolDocumentSettings = {
  name: "Escola Coordena Fácil",
  city: "Goiânia",
  directionName: "Direção escolar",
  header: "Secretaria escolar · Coordena Fácil",
  logoBase64: null,
  logo: null,
  templates: defaultTemplates,
};
const summary = (row: typeof issuedDocuments.$inferSelect) => ({
  id: row.id,
  kind: row.kind,
  studentName: documentSnapshotSchema.parse(row.payload).studentName,
  issuedAt: row.issuedAt.toISOString(),
  revokedAt: row.revokedAt?.toISOString() ?? null,
});
export class DocumentService {
  private reviewSecret = randomBytes(32);
  constructor(
    private db: Database,
    private environment: "development" | "demo" | "production",
    private origin: string | undefined,
    private now = () => new Date(),
    private logoStore: LogoStore = createLogoStore("demo", {}),
  ) {}
  private async config(tx: DatabaseTransaction) {
    const [row] = await tx.select().from(settings).where(eq(settings.key, "document_settings"));
    return row
      ? schoolDocumentSettingsSchema.parse(row.value)
      : this.environment === "production"
        ? null
        : defaults;
  }
  async getSettings(actor: PolicyUser) {
    assertRolePermission(actor, "settings.manage");
    return this.db.transaction(async (tx) => {
      await logAudit(tx, { actor: actor.id, action: "settings.manage", entity: "settings" });
      return (await this.config(tx)) ?? defaults;
    });
  }
  async saveSettings(actor: PolicyUser, input: SchoolDocumentSettings) {
    assertRolePermission(actor, "settings.manage");
    let value: SchoolDocumentSettings;
    let logoBytes: Buffer | undefined;
    try {
      value = schoolDocumentSettingsSchema.parse(input);
      const sanitized = sanitizeLogo(value.logoBase64);
      if (sanitized) logoBytes = Buffer.from(sanitized, "base64");
      value = { ...value, logoBase64: null };
    } catch {
      throw new ApiError(400, "INVALID_INPUT");
    }
    const uploaded = logoBytes ? await storeLogo(this.logoStore, logoBytes) : undefined;
    try {
      await this.db.transaction(async (tx) => {
        await tx.execute("SELECT pg_advisory_xact_lock(48132607)");
        const current = await this.config(tx);
        if (!uploaded && value.logo && digest(value.logo) !== digest(current?.logo))
          throw new ApiError(409, "DOCUMENT_REVIEW_REQUIRED");
        if (uploaded) value.logo = uploaded;
        await tx
          .insert(settings)
          .values({ key: "document_settings", value })
          .onConflictDoUpdate({ target: settings.key, set: { value, updatedAt: this.now() } });
        await logAudit(tx, { actor: actor.id, action: "settings.manage", entity: "settings" });
      });
    } catch (error) {
      if (uploaded) await this.logoStore.remove(uploaded.id).catch(() => {});
      throw error;
    }
    return value;
  }
  private async render(snapshot: DocumentSnapshot) {
    let logo: Buffer | undefined;
    if (snapshot.school.logo) {
      try {
        logo = await this.logoStore.get(snapshot.school.logo.id);
      } catch {
        throw new ApiError(503, "DOCUMENT_STORAGE_UNAVAILABLE");
      }
      if (logoDigest(logo) !== snapshot.school.logo.sha256)
        throw new ApiError(503, "DOCUMENT_STORAGE_UNAVAILABLE");
    }
    return renderDocument(snapshot, logo);
  }
  private sign(actor: PolicyUser, input: DocumentInput, snapshot: DocumentSnapshot) {
    return createHmac("sha256", this.reviewSecret)
      .update(JSON.stringify({ actor: actor.id, input, snapshot }))
      .digest("hex");
  }
  private async snapshot(
    tx: DatabaseTransaction,
    input: DocumentInput,
    code: string,
    issuedAt: string,
  ) {
    const school = await this.config(tx);
    if (!school) throw new ApiError(409, "DOCUMENT_SETTINGS_REQUIRED");
    let origin: URL;
    try {
      origin = new URL(
        this.origin ?? (this.environment === "development" ? "http://127.0.0.1:3000" : ""),
      );
      if (
        origin.username ||
        origin.password ||
        origin.search ||
        origin.hash ||
        origin.pathname !== "/" ||
        (origin.protocol !== "https:" &&
          !(
            this.environment === "development" &&
            origin.protocol === "http:" &&
            ["127.0.0.1", "localhost"].includes(origin.hostname)
          ))
      )
        throw new Error();
    } catch {
      throw new ApiError(409, "DOCUMENT_ORIGIN_REQUIRED");
    }
    const { timezone } = await schoolOptions(tx);
    const dateText = (date: Date) =>
      new Intl.DateTimeFormat("pt-BR", { dateStyle: "long", timeZone: timezone }).format(date);
    let studentId: string,
      occurrence: { description: string; occurredAt: Date; type: string } | undefined;
    if (input.kind === "occurrence_report") {
      const [row] = await tx
        .select({
          studentId: occurrences.studentId,
          description: occurrences.description,
          occurredAt: occurrences.occurredAt,
          type: occurrenceTypes.name,
        })
        .from(occurrences)
        .innerJoin(occurrenceTypes, eq(occurrences.typeId, occurrenceTypes.id))
        .where(and(eq(occurrences.id, input.occurrenceId), isNull(occurrences.deletedAt)));
      if (!row) throw new ApiError(404, "NOT_FOUND");
      studentId = row.studentId;
      occurrence = row;
    } else studentId = input.studentId;
    const [student] = await tx
      .select()
      .from(students)
      .where(and(eq(students.id, studentId), isNull(students.anonymizedAt)));
    if (!student) throw new ApiError(404, "NOT_FOUND");
    const occurredDay = occurrence
      ? new Intl.DateTimeFormat("en-CA", {
          timeZone: timezone,
          year: "numeric",
          month: "2-digit",
          day: "2-digit",
        }).format(occurrence.occurredAt)
      : undefined;
    const [enrollment] = await tx
      .select({ className: schoolClasses.name, year: schoolClasses.year })
      .from(enrollments)
      .innerJoin(schoolClasses, eq(enrollments.classId, schoolClasses.id))
      .where(
        and(
          eq(enrollments.studentId, studentId),
          occurredDay
            ? sql`${enrollments.startDate} <= ${occurredDay} AND (${enrollments.endDate} IS NULL OR ${enrollments.endDate} >= ${occurredDay})`
            : isNull(enrollments.endDate),
        ),
      )
      .orderBy(desc(enrollments.startDate))
      .limit(1);
    if (input.kind === "enrollment_declaration" && (!student.active || !enrollment))
      throw new ApiError(409, "ACTIVE_ENROLLMENT_REQUIRED");
    const fields: Record<string, string> = {
      aluno: student.fullName,
      matricula: student.registrationNumber ?? "não informada",
      turma: enrollment ? `${enrollment.className} (${enrollment.year})` : "não registrada na data",
      responsavel: input.kind === "guardian_attendance_declaration" ? input.guardianName : "",
      data_comparecimento:
        input.kind === "guardian_attendance_declaration"
          ? dateText(new Date(`${input.attendanceDate}T12:00:00-03:00`))
          : "",
      inicio: input.kind === "guardian_attendance_declaration" ? input.startTime : "",
      fim: input.kind === "guardian_attendance_declaration" ? input.endTime : "",
      data_ocorrencia: occurrence
        ? new Intl.DateTimeFormat("pt-BR", {
            timeZone: timezone,
            dateStyle: "long",
            timeStyle: "short",
          }).format(occurrence.occurredAt)
        : "",
      tipo: occurrence?.type ?? "",
      relato: occurrence?.description ?? "",
      complemento:
        input.kind === "occurrence_report" ? input.additionalText || "Sem complemento." : "",
    };
    const { templates, logoBase64: _inputOnly, ...schoolSnapshot } = school;
    const snapshot = documentSnapshotSchema.parse({
      version: 1,
      kind: input.kind,
      title: documentTitles[input.kind],
      body: templates[input.kind].replace(
        /\{\{(.*?)\}\}/g,
        (_all, key: string) => fields[key] ?? "",
      ),
      school: schoolSnapshot,
      studentName: student.fullName,
      issuedAt,
      dateText: dateText(new Date(issuedAt)),
      code,
      verificationUrl: new URL(`/verify/${code}`, origin).href,
      demo: this.environment !== "production",
    });
    return { snapshot, studentId };
  }
  async preview(actor: PolicyUser, input: DocumentInput) {
    assertRolePermission(actor, permission(input.kind));
    return this.db.transaction(async (tx) => {
      const { snapshot } = await this.snapshot(
        tx,
        input,
        randomBytes(16).toString("hex"),
        this.now().toISOString(),
      );
      await this.render(snapshot);
      await logAudit(tx, {
        actor: actor.id,
        action: "document.view",
        entity: "document",
        entityId: input.id,
      });
      return {
        snapshot,
        reviewToken: `${snapshot.code}.${snapshot.issuedAt}.${this.sign(actor, input, snapshot)}`,
      };
    });
  }
  async issue(actor: PolicyUser, input: DocumentInput, token: string) {
    assertRolePermission(actor, permission(input.kind));
    return this.db.transaction(async (tx) => {
      await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtextextended(${input.id}, 7))`);
      const [existing] = await tx
        .select()
        .from(issuedDocuments)
        .where(eq(issuedDocuments.id, input.id));
      if (existing) {
        if (existing.issuedBy !== actor.id || existing.requestDigest !== digest(input))
          throw new ApiError(409, "DOCUMENT_CONFLICT");
        await logAudit(tx, {
          actor: actor.id,
          action: "document.view",
          entity: "document",
          entityId: existing.id,
        });
        return summary(existing);
      }
      // ISO timestamps contain a decimal point, so split around the fixed code and signature.
      const match = /^([a-f0-9]{32})\.(.+)\.([a-f0-9]{64})$/.exec(token);
      if (!match) throw new ApiError(409, "DOCUMENT_REVIEW_REQUIRED");
      const [, code, issuedAt, signature] = match;
      if (
        !code ||
        !issuedAt ||
        !signature ||
        !Number.isFinite(Date.parse(issuedAt)) ||
        this.now().getTime() - Date.parse(issuedAt) > 900000 ||
        Date.parse(issuedAt) > this.now().getTime()
      )
        throw new ApiError(409, "DOCUMENT_REVIEW_REQUIRED");
      const { snapshot, studentId } = await this.snapshot(tx, input, code, issuedAt);
      if (
        !timingSafeEqual(
          Buffer.from(signature, "hex"),
          Buffer.from(this.sign(actor, input, snapshot), "hex"),
        )
      )
        throw new ApiError(409, "DOCUMENT_REVIEW_REQUIRED");
      const pdf = await this.render(snapshot);
      if (pdf.length > 4000000) throw new ApiError(400, "DOCUMENT_TOO_LARGE");
      const [row] = await tx
        .insert(issuedDocuments)
        .values({
          id: input.id,
          kind: input.kind,
          studentId,
          occurrenceId: input.kind === "occurrence_report" ? input.occurrenceId : null,
          issuedBy: actor.id,
          issuedAt: new Date(issuedAt),
          verificationCode: code,
          payload: snapshot,
          requestDigest: digest(input),
        })
        .returning();
      if (!row) throw new ApiError(500, "INTERNAL_ERROR");
      await logAudit(tx, {
        actor: actor.id,
        action: "document.issue",
        entity: "document",
        entityId: row.id,
      });
      return summary(row);
    });
  }
  async list(actor: PolicyUser, page: number) {
    assertRolePermission(actor, "document.declaration");
    return this.db.transaction(async (tx) => {
      const where =
        actor.role === "secretary"
          ? sql`${issuedDocuments.kind} <> 'occurrence_report'`
          : undefined;
      const [count] = await tx
        .select({ total: sql<number>`count(*)::int` })
        .from(issuedDocuments)
        .where(where);
      const total = count?.total ?? 0,
        pages = Math.max(1, Math.ceil(total / 20)),
        current = Math.min(page, pages);
      const rows = await tx
        .select()
        .from(issuedDocuments)
        .where(where)
        .orderBy(desc(issuedDocuments.issuedAt), issuedDocuments.id)
        .limit(20)
        .offset((current - 1) * 20);
      await logAudit(tx, { actor: actor.id, action: "document.view", entity: "document" });
      return { items: rows.map(summary), page: current, pages, total };
    });
  }
  async pdf(actor: PolicyUser, id: string) {
    assertRolePermission(actor, "document.declaration");
    return this.db.transaction(async (tx) => {
      const [row] = await tx.select().from(issuedDocuments).where(eq(issuedDocuments.id, id));
      if (!row) throw new ApiError(404, "NOT_FOUND");
      assertRolePermission(actor, permission(row.kind));
      if (row.revokedAt) throw new ApiError(409, "DOCUMENT_REVOKED");
      const buffer = await this.render(documentSnapshotSchema.parse(row.payload));
      await logAudit(tx, {
        actor: actor.id,
        action: "document.view",
        entity: "document",
        entityId: id,
      });
      return buffer;
    });
  }
  async revoke(actor: PolicyUser, id: string) {
    assertRolePermission(actor, "document.revoke");
    await this.db.transaction(async (tx) => {
      const [row] = await tx
        .select()
        .from(issuedDocuments)
        .where(eq(issuedDocuments.id, id))
        .for("update");
      if (!row) throw new ApiError(404, "NOT_FOUND");
      if (row.revokedAt) return;
      await tx
        .update(issuedDocuments)
        .set({ revokedAt: this.now() })
        .where(eq(issuedDocuments.id, id));
      await logAudit(tx, {
        actor: actor.id,
        action: "document.revoke",
        entity: "document",
        entityId: id,
      });
    });
  }
  async verify(code: string) {
    // Deliberately project only public fields; never return the stored payload.
    const [row] = await this.db
      .select({
        kind: issuedDocuments.kind,
        issuedAt: issuedDocuments.issuedAt,
        schoolName: sql<string>`${issuedDocuments.payload}->'school'->>'name'`,
        revokedAt: issuedDocuments.revokedAt,
      })
      .from(issuedDocuments)
      .where(eq(issuedDocuments.verificationCode, code));
    if (!row) throw new ApiError(404, "NOT_FOUND");
    return {
      kind: row.kind,
      issuedAt: row.issuedAt.toISOString(),
      schoolName: row.schoolName,
      status: row.revokedAt ? ("revoked" as const) : ("valid" as const),
    };
  }
}
