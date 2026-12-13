import type { OccurrenceFilters } from "@coordenafacil/shared";
import { and, asc, desc, eq, isNull, ne, type SQL, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import type { Database } from "../../db/connection.ts";
import {
  enrollments,
  occurrences,
  occurrenceTypes,
  schoolClasses,
  students,
  users,
} from "../../db/schema.ts";
export type Transaction = Parameters<Parameters<Database["transaction"]>[0]>[0];
const author = alias(users, "author"),
  assignee = alias(users, "assignee");
const projection = {
  id: occurrences.id,
  studentId: occurrences.studentId,
  studentName: students.fullName,
  className: schoolClasses.name,
  typeId: occurrences.typeId,
  occurredAt: occurrences.occurredAt,
  description: occurrences.description,
  status: occurrences.status,
  reviewFlag: occurrences.reviewFlag,
  createdBy: occurrences.createdBy,
  authorName: author.name,
  assignedTo: occurrences.assignedTo,
  assignedName: assignee.name,
  followUpDueDate: occurrences.followUpDueDate,
  sigeRegisteredAt: occurrences.sigeRegisteredAt,
  createdAt: occurrences.createdAt,
  updatedAt: occurrences.updatedAt,
};

export function summaryQuery(tx: Transaction) {
  return tx
    .select({ ...projection, typeName: occurrenceTypes.name })
    .from(occurrences)
    .innerJoin(students, eq(students.id, occurrences.studentId))
    .innerJoin(occurrenceTypes, eq(occurrenceTypes.id, occurrences.typeId))
    .innerJoin(author, eq(author.id, occurrences.createdBy))
    .leftJoin(assignee, eq(assignee.id, occurrences.assignedTo))
    .leftJoin(enrollments, and(eq(enrollments.studentId, students.id), isNull(enrollments.endDate)))
    .leftJoin(schoolClasses, eq(schoolClasses.id, enrollments.classId));
}
export function filtersWhere(
  filters: OccurrenceFilters,
  authorScope: string | undefined,
  actorId: string,
  timezone: string,
) {
  const conditions: SQL[] = [isNull(occurrences.deletedAt)];
  if (authorScope) conditions.push(eq(occurrences.createdBy, authorScope));
  if (filters.studentId) conditions.push(eq(occurrences.studentId, filters.studentId));
  if (filters.typeId) conditions.push(eq(occurrences.typeId, filters.typeId));
  if (filters.status) conditions.push(eq(occurrences.status, filters.status));
  if (filters.authorId) conditions.push(eq(occurrences.createdBy, filters.authorId));
  if (filters.assignedTo) conditions.push(eq(occurrences.assignedTo, filters.assignedTo));
  if (filters.from)
    conditions.push(
      sql`${occurrences.occurredAt} >= (${filters.from}::date::timestamp AT TIME ZONE ${timezone})`,
    );
  if (filters.to)
    conditions.push(
      sql`${occurrences.occurredAt} < ((${filters.to}::date+1)::timestamp AT TIME ZONE ${timezone})`,
    );
  if (filters.mineReturns)
    conditions.push(eq(occurrences.assignedTo, actorId), ne(occurrences.status, "resolved"));
  return and(...conditions);
}
export function returnsOrder(today: string) {
  return [
    asc(
      sql`CASE WHEN ${occurrences.followUpDueDate} <= ${today}::date THEN 0 WHEN ${occurrences.followUpDueDate} IS NOT NULL THEN 1 ELSE 2 END`,
    ),
    asc(occurrences.followUpDueDate),
    desc(occurrences.occurredAt),
    desc(occurrences.id),
  ];
}
