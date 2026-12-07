import { and, desc, eq, isNull, sql } from "drizzle-orm";
import { logAudit } from "../../audit/index.ts";
import type { Database } from "../../db/connection.ts";
import { enrollments, occurrences, schoolClasses, students } from "../../db/schema.ts";
import { searchStudentRows } from "../../db/search-students.ts";
import { assertRolePermission, type PolicyUser } from "../../policies/index.ts";

export class StudentService {
  db: Database;
  constructor(db: Database) {
    this.db = db;
  }
  async lookup(actor: PolicyUser) {
    assertRolePermission(actor, "student.list");
    return this.db.transaction(async (tx) => {
      const rows = await tx
        .select({
          id: students.id,
          fullName: students.fullName,
          classId: schoolClasses.id,
          className: schoolClasses.name,
        })
        .from(students)
        .leftJoin(
          enrollments,
          and(eq(enrollments.studentId, students.id), isNull(enrollments.endDate)),
        )
        .leftJoin(schoolClasses, eq(schoolClasses.id, enrollments.classId))
        .where(eq(students.active, true))
        .orderBy(students.fullName);
      const classes = await tx
        .select({ id: schoolClasses.id, name: schoolClasses.name })
        .from(schoolClasses)
        .orderBy(schoolClasses.name);
      const recent = await tx
        .select({ id: occurrences.studentId })
        .from(occurrences)
        .where(and(eq(occurrences.createdBy, actor.id), isNull(occurrences.deletedAt)))
        .groupBy(occurrences.studentId)
        .orderBy(desc(sql`max(${occurrences.createdAt})`))
        .limit(5);
      await logAudit(tx, { actor: actor.id, action: "student.view", entity: "student" });
      return { students: rows, classes, recentStudentIds: recent.map((row) => row.id) };
    });
  }
  async search(actor: PolicyUser, query: string) {
    assertRolePermission(actor, "student.list");
    return this.db.transaction(async (tx) => {
      const rows = await searchStudentRows(tx, query);
      await logAudit(tx, { actor: actor.id, action: "student.view", entity: "student" });
      return { students: rows };
    });
  }
}
