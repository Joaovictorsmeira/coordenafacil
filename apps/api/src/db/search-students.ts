import { and, asc, eq, isNull, sql } from "drizzle-orm";
import type { Database, DatabaseTransaction } from "./connection.ts";
import { enrollments, schoolClasses, students } from "./schema.ts";

// Word similarity also finds a short first name inside a longer full name.
export async function searchStudents(db: Database, query: string) {
  return db.transaction((tx) => searchStudentRows(tx, query));
}
export async function searchStudentRows(tx: DatabaseTransaction, query: string) {
  await tx.execute(sql`SELECT set_config('search_path',format('public,%I,pg_catalog',n.nspname),true)
      FROM pg_extension e JOIN pg_namespace n ON n.oid=e.extnamespace WHERE e.extname='pg_trgm'`);
  await tx.execute(sql`SELECT set_config('pg_trgm.word_similarity_threshold','0.3',true)`);
  return tx
    .select({
      id: students.id,
      fullName: students.fullName,
      classId: schoolClasses.id,
      className: schoolClasses.name,
    })
    .from(students)
    .leftJoin(enrollments, and(eq(enrollments.studentId, students.id), isNull(enrollments.endDate)))
    .leftJoin(schoolClasses, eq(schoolClasses.id, enrollments.classId))
    .where(
      sql`public.normalize_name(${students.fullName}) %> public.normalize_name(${query}) AND ${students.active} = true`,
    )
    .orderBy(
      sql`word_similarity(public.normalize_name(${query}),public.normalize_name(${students.fullName})) DESC`,
      asc(students.fullName),
      asc(students.id),
    )
    .limit(20);
}
