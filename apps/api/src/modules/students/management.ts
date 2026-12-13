import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import type {
  ImportInput,
  ImportPreview,
  SchoolClassInput,
  StudentCreate,
  StudentInput,
  StudentListFilters,
} from "@coordenafacil/shared";
import { studentListFiltersSchema, studentPageSize } from "@coordenafacil/shared";
import { and, desc, eq, inArray, isNull, sql } from "drizzle-orm";
import { logAudit } from "../../audit/index.ts";
import type { Database, DatabaseTransaction } from "../../db/connection.ts";
import { enrollments, schoolClasses, students } from "../../db/schema.ts";
import { ApiError } from "../../errors.ts";
import { assertRolePermission, type PolicyUser } from "../../policies/index.ts";
import { parseStudentCsv } from "./csv.ts";

const clean = (input: StudentInput): StudentInput => ({
  ...input,
  registrationNumber: input.registrationNumber || null,
  guardianName: input.guardianName || null,
  guardianPhone: input.guardianPhone || null,
});
const studentColumns = {
  id: students.id,
  fullName: students.fullName,
  registrationNumber: students.registrationNumber,
  birthDate: students.birthDate,
  guardianName: students.guardianName,
  guardianPhone: students.guardianPhone,
  active: students.active,
};
const classColumns = {
  id: schoolClasses.id,
  name: schoolClasses.name,
  year: schoolClasses.year,
  shift: schoolClasses.shift,
};
export class StudentManagement {
  private reviewSecret = randomBytes(32);
  constructor(private db: Database) {}
  private async write<T>(run: (tx: DatabaseTransaction) => Promise<T>) {
    return this.db.transaction(async (tx) => {
      await tx.execute("SELECT pg_advisory_xact_lock(48132606)");
      return run(tx);
    });
  }
  async classes(actor: PolicyUser) {
    assertRolePermission(actor, "student.manage");
    return this.db.transaction(async (tx) => {
      const items = await tx
        .select(classColumns)
        .from(schoolClasses)
        .orderBy(desc(schoolClasses.year), schoolClasses.name);
      await logAudit(tx, { actor: actor.id, action: "class.view", entity: "class" });
      return { items };
    });
  }
  private async classFor(tx: DatabaseTransaction, input: SchoolClassInput, create: boolean) {
    const [found] = await tx
      .select(classColumns)
      .from(schoolClasses)
      .where(
        and(
          sql`lower(${schoolClasses.name})=lower(${input.name})`,
          eq(schoolClasses.year, input.year),
          eq(schoolClasses.shift, input.shift),
        ),
      );
    if (found || !create) return found;
    const [row] = await tx.insert(schoolClasses).values(input).returning(classColumns);
    return row;
  }
  async saveClass(actor: PolicyUser, input: SchoolClassInput, id?: string) {
    assertRolePermission(actor, "student.manage");
    return this.write(async (tx) => {
      const duplicate = await this.classFor(tx, input, false);
      if (duplicate && duplicate.id !== id) throw new ApiError(409, "CLASS_CONFLICT");
      const [row] = id
        ? await tx
            .update(schoolClasses)
            .set({ ...input, updatedAt: new Date() })
            .where(eq(schoolClasses.id, id))
            .returning(classColumns)
        : await tx.insert(schoolClasses).values(input).returning(classColumns);
      if (!row) throw new ApiError(404, "CLASS_NOT_FOUND");
      await logAudit(tx, {
        actor: actor.id,
        action: id ? "class.update" : "class.create",
        entity: "class",
        entityId: row.id,
      });
      return row;
    });
  }
  async deleteClass(actor: PolicyUser, id: string) {
    assertRolePermission(actor, "student.manage");
    return this.write(async (tx) => {
      if (
        (
          await tx
            .select({ id: enrollments.id })
            .from(enrollments)
            .where(eq(enrollments.classId, id))
            .limit(1)
        ).length
      )
        throw new ApiError(409, "CLASS_IN_USE");
      const [row] = await tx
        .delete(schoolClasses)
        .where(eq(schoolClasses.id, id))
        .returning({ id: schoolClasses.id });
      if (!row) throw new ApiError(404, "CLASS_NOT_FOUND");
      await logAudit(tx, {
        actor: actor.id,
        action: "class.delete",
        entity: "class",
        entityId: id,
      });
    });
  }
  // Old service-worker clients still validate this original GET response.
  async legacyList(actor: PolicyUser, page = 1) {
    assertRolePermission(actor, "student.view");
    return this.db.transaction(async (tx) => {
      const items = await tx
        .select(studentColumns)
        .from(students)
        .where(isNull(students.anonymizedAt))
        .orderBy(students.fullName, students.id)
        .limit(100)
        .offset((page - 1) * 100);
      await logAudit(tx, { actor: actor.id, action: "student.view", entity: "student" });
      return { items };
    });
  }
  async list(
    actor: PolicyUser,
    input: StudentListFilters | number = studentListFiltersSchema.parse({}),
  ) {
    assertRolePermission(actor, "student.view");
    const filters = studentListFiltersSchema.parse(
      typeof input === "number" ? { page: input } : input,
    );
    const query = filters.q.replace(/[\\%_]/g, "\\$&");
    const where = and(
      isNull(students.anonymizedAt),
      filters.q
        ? sql`public.normalize_name(${students.fullName}) LIKE public.normalize_name(${`%${query}%`})`
        : undefined,
      filters.classId === "none"
        ? isNull(enrollments.id)
        : filters.classId
          ? eq(enrollments.classId, filters.classId)
          : undefined,
      filters.status === "all" ? undefined : eq(students.active, filters.status === "active"),
    );
    const currentEnrollment = and(
      eq(enrollments.studentId, students.id),
      isNull(enrollments.endDate),
    );
    return this.db.transaction(async (tx) => {
      const [count] = await tx
        .select({ total: sql<number>`count(*)::int` })
        .from(students)
        .leftJoin(enrollments, currentEnrollment)
        .where(where);
      const total = count?.total ?? 0;
      const totalPages = Math.max(1, Math.ceil(total / studentPageSize));
      const page = Math.min(filters.page, totalPages);
      const items = await tx
        .select({
          id: students.id,
          fullName: students.fullName,
          registrationNumber: students.registrationNumber,
          active: students.active,
          classId: schoolClasses.id,
          className: schoolClasses.name,
          classYear: schoolClasses.year,
          classShift: schoolClasses.shift,
        })
        .from(students)
        .leftJoin(enrollments, currentEnrollment)
        .leftJoin(schoolClasses, eq(schoolClasses.id, enrollments.classId))
        .where(where)
        .orderBy(students.fullName, students.id)
        .limit(studentPageSize)
        .offset((page - 1) * studentPageSize);
      await logAudit(tx, { actor: actor.id, action: "student.view", entity: "student" });
      return { items, page, pageSize: studentPageSize, total, totalPages };
    });
  }
  private async find(tx: DatabaseTransaction, id: string) {
    const [row] = await tx
      .select(studentColumns)
      .from(students)
      .where(and(eq(students.id, id), isNull(students.anonymizedAt)));
    if (!row) throw new ApiError(404, "STUDENT_NOT_FOUND");
    return row;
  }
  async detail(actor: PolicyUser, id: string) {
    assertRolePermission(actor, "student.view");
    return this.db.transaction(async (tx) => {
      const student = await this.find(tx, id);
      const history = await tx
        .select({
          id: enrollments.id,
          classId: schoolClasses.id,
          className: schoolClasses.name,
          startDate: enrollments.startDate,
          endDate: enrollments.endDate,
        })
        .from(enrollments)
        .innerJoin(schoolClasses, eq(schoolClasses.id, enrollments.classId))
        .where(eq(enrollments.studentId, id))
        .orderBy(desc(enrollments.startDate), desc(enrollments.createdAt));
      await logAudit(tx, {
        actor: actor.id,
        action: "student.view",
        entity: "student",
        entityId: id,
      });
      return { student, enrollments: history };
    });
  }
  private async uniqueRegistration(tx: DatabaseTransaction, number: string | null, id?: string) {
    if (!number) return;
    const [found] = await tx
      .select({ id: students.id })
      .from(students)
      .where(eq(students.registrationNumber, number));
    if (found && found.id !== id) throw new ApiError(409, "STUDENT_REGISTRATION_CONFLICT");
  }
  private async transferIn(
    tx: DatabaseTransaction,
    actor: PolicyUser,
    id: string,
    classId: string,
    startDate: string,
  ) {
    const student = await this.find(tx, id);
    if (!student.active) throw new ApiError(409, "STUDENT_INACTIVE");
    const [target] = await tx
      .select({ id: schoolClasses.id })
      .from(schoolClasses)
      .where(eq(schoolClasses.id, classId));
    if (!target) throw new ApiError(404, "CLASS_NOT_FOUND");
    const [current] = await tx
      .select()
      .from(enrollments)
      .where(and(eq(enrollments.studentId, id), isNull(enrollments.endDate)));
    if (current?.classId === classId) return;
    if (current && startDate < current.startDate) throw new ApiError(409, "TRANSFER_DATE");
    if (current)
      await tx
        .update(enrollments)
        .set({ endDate: startDate, updatedAt: new Date() })
        .where(eq(enrollments.id, current.id));
    await tx.insert(enrollments).values({ studentId: id, classId, startDate });
    await logAudit(tx, {
      actor: actor.id,
      action: "student.transfer",
      entity: "student",
      entityId: id,
    });
  }
  async create(actor: PolicyUser, input: StudentCreate) {
    assertRolePermission(actor, "student.manage");
    return this.write(async (tx) => {
      const { classId, startDate, id, ...fields } = input;
      const content = clean(fields);
      await this.uniqueRegistration(tx, content.registrationNumber, id);
      if (id) {
        const [existing] = await tx
          .select(studentColumns)
          .from(students)
          .where(eq(students.id, id));
        if (existing) {
          const [enrollment] = await tx
            .select()
            .from(enrollments)
            .where(and(eq(enrollments.studentId, id), isNull(enrollments.endDate)));
          if (
            Object.entries(content).some(
              ([key, value]) => existing[key as keyof typeof existing] !== value,
            ) ||
            (enrollment?.classId ?? null) !== classId
          )
            throw new ApiError(409, "STUDENT_ID_CONFLICT");
          return existing;
        }
      }
      const [row] = await tx
        .insert(students)
        .values({ ...content, ...(id ? { id } : {}) })
        .returning(studentColumns);
      if (!row) throw new ApiError(500, "INTERNAL_ERROR");
      if (classId) await this.transferIn(tx, actor, row.id, classId, startDate);
      await logAudit(tx, {
        actor: actor.id,
        action: "student.create",
        entity: "student",
        entityId: row.id,
      });
      return row;
    });
  }
  async edit(actor: PolicyUser, id: string, input: StudentInput) {
    assertRolePermission(actor, "student.manage");
    return this.write(async (tx) => {
      await this.find(tx, id);
      const content = clean(input);
      await this.uniqueRegistration(tx, content.registrationNumber, id);
      const [row] = await tx
        .update(students)
        .set({ ...content, updatedAt: new Date() })
        .where(eq(students.id, id))
        .returning(studentColumns);
      await logAudit(tx, {
        actor: actor.id,
        action: "student.update",
        entity: "student",
        entityId: id,
      });
      return row;
    });
  }
  async active(actor: PolicyUser, id: string, active: boolean) {
    assertRolePermission(actor, "student.manage");
    return this.write(async (tx) => {
      await this.find(tx, id);
      const [row] = await tx
        .update(students)
        .set({ active, updatedAt: new Date() })
        .where(eq(students.id, id))
        .returning(studentColumns);
      await logAudit(tx, {
        actor: actor.id,
        action: "student.active",
        entity: "student",
        entityId: id,
      });
      return row;
    });
  }
  async transfer(actor: PolicyUser, id: string, input: { classId: string; startDate: string }) {
    assertRolePermission(actor, "student.manage");
    return this.write((tx) => this.transferIn(tx, actor, id, input.classId, input.startDate));
  }
  private signature(actor: PolicyUser, input: ImportInput, snapshot: unknown, expires: number) {
    return createHmac("sha256", this.reviewSecret)
      .update(JSON.stringify([actor.id, input, snapshot, expires]))
      .digest("hex");
  }
  private async review(tx: DatabaseTransaction, input: ImportInput) {
    const parsed = parseStudentCsv(input);
    const registered = parsed.rows.length
      ? await tx
          .select()
          .from(students)
          .where(
            inArray(
              students.registrationNumber,
              parsed.rows.map((r) => r.registrationNumber),
            ),
          )
          .orderBy(students.id)
      : [];
    const classes = await tx
      .select(classColumns)
      .from(schoolClasses)
      .where(and(eq(schoolClasses.year, input.year), eq(schoolClasses.shift, input.shift)))
      .orderBy(schoolClasses.id);
    const current = registered.length
      ? await tx
          .select()
          .from(enrollments)
          .where(
            and(
              inArray(
                enrollments.studentId,
                registered.map((s) => s.id),
              ),
              isNull(enrollments.endDate),
            ),
          )
          .orderBy(enrollments.id)
      : [];
    const issues = [...parsed.issues];
    const rows: ImportPreview["rows"] = parsed.rows.map((r) => {
      const student = registered.find((s) => s.registrationNumber === r.registrationNumber);
      const enrollment = current.find((e) => e.studentId === student?.id);
      const target = classes.filter(
        (c) => c.name.toLocaleLowerCase("pt-BR") === r.className.toLocaleLowerCase("pt-BR"),
      );
      if (target.length > 1) issues.push({ line: r.line, code: "CSV_CLASS_AMBIGUOUS" });
      if (student && !student.active) issues.push({ line: r.line, code: "CSV_INACTIVE" });
      if (
        enrollment &&
        enrollment.classId !== target[0]?.id &&
        input.startDate < enrollment.startDate
      )
        issues.push({ line: r.line, code: "CSV_TRANSFER_DATE" });
      return {
        line: r.line,
        fullName: r.fullName,
        registrationNumber: r.registrationNumber,
        className: r.className,
        action: !student
          ? "create"
          : !enrollment || !target[0] || enrollment.classId !== target[0].id
            ? "transfer"
            : "update",
      };
    });
    return {
      parsed,
      registered,
      classes,
      current,
      issues,
      rows,
      snapshot: [registered, classes, current],
    };
  }
  async preview(actor: PolicyUser, input: ImportInput): Promise<ImportPreview> {
    assertRolePermission(actor, "student.manage");
    return this.db.transaction(async (tx) => {
      const review = await this.review(tx, input),
        expires = Date.now() + 15 * 60 * 1000;
      await logAudit(tx, { actor: actor.id, action: "student.import.preview", entity: "student" });
      return {
        encoding: review.parsed.encoding,
        rows: review.rows,
        issues: review.issues,
        reviewToken: review.issues.length
          ? null
          : `${expires}.${this.signature(actor, input, review.snapshot, expires)}`,
      };
    });
  }
  async confirm(actor: PolicyUser, input: ImportInput, token: string) {
    assertRolePermission(actor, "student.manage");
    return this.write(async (tx) => {
      const review = await this.review(tx, input);
      const [expiresText, provided = ""] = token.split(".");
      const expires = Number(expiresText);
      const expected = this.signature(actor, input, review.snapshot, expires);
      if (
        !Number.isSafeInteger(expires) ||
        expires < Date.now() ||
        !/^[a-f0-9]{64}$/.test(provided) ||
        !timingSafeEqual(Buffer.from(provided), Buffer.from(expected)) ||
        review.issues.length
      )
        throw new ApiError(409, "IMPORT_REVIEW_REQUIRED");
      const auditedClasses = new Set(review.classes.map((item) => item.id));
      for (const row of review.parsed.rows) {
        const target = await this.classFor(
          tx,
          { name: row.className, year: input.year, shift: input.shift },
          true,
        );
        if (!target) throw new ApiError(500, "INTERNAL_ERROR");
        if (!auditedClasses.has(target.id)) {
          await logAudit(tx, {
            actor: actor.id,
            action: "class.create",
            entity: "class",
            entityId: target.id,
          });
          auditedClasses.add(target.id);
        }
        const existing = review.registered.find(
          (s) => s.registrationNumber === row.registrationNumber,
        );
        const content = {
          fullName: row.fullName,
          registrationNumber: row.registrationNumber,
          ...(row.guardianName === undefined ? {} : { guardianName: row.guardianName || null }),
          ...(row.guardianPhone === undefined ? {} : { guardianPhone: row.guardianPhone || null }),
        };
        const [student] = existing
          ? await tx
              .update(students)
              .set({ ...content, updatedAt: new Date() })
              .where(eq(students.id, existing.id))
              .returning({ id: students.id })
          : await tx.insert(students).values(content).returning({ id: students.id });
        if (!student) throw new ApiError(500, "INTERNAL_ERROR");
        await this.transferIn(tx, actor, student.id, target.id, input.startDate);
        await logAudit(tx, {
          actor: actor.id,
          action: existing ? "student.update" : "student.create",
          entity: "student",
          entityId: student.id,
        });
      }
      await logAudit(tx, { actor: actor.id, action: "student.import", entity: "student" });
      return { processed: review.parsed.rows.length };
    });
  }
}
