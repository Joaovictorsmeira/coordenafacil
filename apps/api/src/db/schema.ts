import { sql } from "drizzle-orm";
import {
  bigserial,
  boolean,
  check,
  date,
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

const timestamps = () => ({
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const usageMetrics = pgTable(
  "usage_metrics",
  {
    id: uuid().primaryKey().defaultRandom(),
    event: text().notNull(),
    role: text({ enum: ["teacher", "coordination", "direction"] }).notNull(),
    durationMs: integer("duration_ms").notNull(),
    offline: boolean().notNull(),
    at: timestamp({ withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    check("metrics_event_check", sql`${t.event} = 'occurrence.completed'`),
    check("metrics_role_check", sql`${t.role} IN ('teacher','coordination','direction')`),
    check("metrics_duration_check", sql`${t.durationMs} >= 0 AND ${t.durationMs} <= 86400000`),
    index("metrics_at").on(t.at),
  ],
).enableRLS();

// Durable work queued in the same transaction as erasure; no object contents are stored here.
export const storageDeletions = pgTable("storage_deletions", {
  key: uuid().primaryKey(),
  queuedAt: timestamp("queued_at", { withTimezone: true }).notNull().defaultNow(),
}).enableRLS();

export const users = pgTable(
  "users",
  {
    id: uuid().primaryKey().defaultRandom(),
    name: text().notNull(),
    email: text().notNull(),
    passwordHash: text("password_hash").notNull(),
    role: text({ enum: ["teacher", "secretary", "coordination", "direction"] }).notNull(),
    active: boolean().notNull().default(true),
    mustChangePassword: boolean("must_change_password").notNull().default(true),
    lastLoginAt: timestamp("last_login_at", { withTimezone: true }),
    ...timestamps(),
  },
  (t) => [
    uniqueIndex("users_email_unique").on(sql`lower(${t.email})`),
    check("users_role_check", sql`${t.role} IN ('teacher','secretary','coordination','direction')`),
  ],
).enableRLS();

export const sessions = pgTable("sessions", {
  // Only the hash of the random session token is stored.
  id: text().primaryKey(),
  userId: uuid("user_id")
    .notNull()
    .references(() => users.id),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  lastSeenAt: timestamp("last_seen_at", { withTimezone: true }).notNull().defaultNow(),
}).enableRLS();

export const loginThrottles = pgTable("login_throttles", {
  key: text().primaryKey(),
  failures: integer().notNull(),
  blockedUntil: timestamp("blocked_until", { withTimezone: true }),
}).enableRLS();

export const students = pgTable(
  "students",
  {
    id: uuid().primaryKey().defaultRandom(),
    fullName: text("full_name").notNull(),
    registrationNumber: text("registration_number"),
    birthDate: date("birth_date"),
    guardianName: text("guardian_name"),
    guardianPhone: text("guardian_phone"),
    active: boolean().notNull().default(true),
    anonymizedAt: timestamp("anonymized_at", { withTimezone: true }),
    ...timestamps(),
  },
  (t) => [
    index("students_name_trgm").using(
      "gin",
      sql`public.normalize_name(${t.fullName}) gin_trgm_ops`,
    ),
    uniqueIndex("students_registration_unique")
      .on(t.registrationNumber)
      .where(sql`${t.registrationNumber} IS NOT NULL`),
  ],
).enableRLS();

export const schoolClasses = pgTable(
  "school_classes",
  {
    id: uuid().primaryKey().defaultRandom(),
    name: text().notNull(),
    year: integer().notNull(),
    shift: text({ enum: ["morning", "afternoon", "evening"] }).notNull(),
    ...timestamps(),
  },
  (t) => [check("classes_shift_check", sql`${t.shift} IN ('morning','afternoon','evening')`)],
).enableRLS();

export const enrollments = pgTable(
  "enrollments",
  {
    id: uuid().primaryKey().defaultRandom(),
    studentId: uuid("student_id")
      .notNull()
      .references(() => students.id),
    classId: uuid("class_id")
      .notNull()
      .references(() => schoolClasses.id),
    startDate: date("start_date").notNull(),
    endDate: date("end_date"),
    ...timestamps(),
  },
  (t) => [
    check("enrollments_period_check", sql`${t.endDate} IS NULL OR ${t.endDate} >= ${t.startDate}`),
    uniqueIndex("enrollments_one_active").on(t.studentId).where(sql`${t.endDate} IS NULL`),
  ],
).enableRLS();

export const occurrenceTypes = pgTable(
  "occurrence_types",
  {
    id: uuid().primaryKey().defaultRandom(),
    name: text().notNull().unique(),
    severity: text({ enum: ["info", "attention", "serious"] }).notNull(),
    active: boolean().notNull().default(true),
    ...timestamps(),
  },
  (t) => [check("types_severity_check", sql`${t.severity} IN ('info','attention','serious')`)],
).enableRLS();

export const occurrences = pgTable(
  "occurrences",
  {
    id: uuid().primaryKey().defaultRandom(),
    studentId: uuid("student_id")
      .notNull()
      .references(() => students.id),
    typeId: uuid("type_id")
      .notNull()
      .references(() => occurrenceTypes.id),
    occurredAt: timestamp("occurred_at", { withTimezone: true }).notNull(),
    description: text().notNull().default(""),
    status: text({ enum: ["open", "in_progress", "resolved"] })
      .notNull()
      .default("open"),
    createdBy: uuid("created_by")
      .notNull()
      .references(() => users.id),
    clientCreatedAt: timestamp("client_created_at", { withTimezone: true }),
    origin: text({ enum: ["online", "offline_sync"] })
      .notNull()
      .default("online"),
    reviewFlag: text("review_flag", { enum: ["none", "possible_duplicate"] })
      .notNull()
      .default("none"),
    assignedTo: uuid("assigned_to").references(() => users.id),
    followUpDueDate: date("follow_up_due_date"),
    sigeRegisteredAt: timestamp("sige_registered_at", { withTimezone: true }),
    deletedAt: timestamp("deleted_at", { withTimezone: true }),
    deletedReason: text("deleted_reason", { enum: ["deleted", "withdrawn_duplicate"] }),
    ...timestamps(),
  },
  (t) => [
    index("occurrences_student_date").on(t.studentId, t.occurredAt),
    index("occurrences_active_date")
      .on(t.occurredAt, t.studentId)
      .where(sql`${t.deletedAt} IS NULL`),
    index("occurrences_pending_type_created")
      .on(t.typeId, t.createdAt)
      .where(sql`${t.deletedAt} IS NULL AND ${t.status} <> 'resolved'`),
    index("occurrences_status").on(t.status),
    index("occurrences_follow_up").on(t.assignedTo, t.followUpDueDate),
    check("occurrences_status_check", sql`${t.status} IN ('open','in_progress','resolved')`),
    check("occurrences_origin_check", sql`${t.origin} IN ('online','offline_sync')`),
    check("occurrences_review_check", sql`${t.reviewFlag} IN ('none','possible_duplicate')`),
    check(
      "occurrences_deleted_check",
      sql`(${t.deletedAt} IS NULL AND ${t.deletedReason} IS NULL) OR (${t.deletedAt} IS NOT NULL AND ${t.deletedReason} IS NOT NULL AND ${t.deletedReason} IN ('deleted','withdrawn_duplicate'))`,
    ),
  ],
).enableRLS();

export const occurrenceNotes = pgTable("occurrence_notes", {
  id: uuid().primaryKey().defaultRandom(),
  occurrenceId: uuid("occurrence_id")
    .notNull()
    .references(() => occurrences.id),
  authorId: uuid("author_id")
    .notNull()
    .references(() => users.id),
  text: text().notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}).enableRLS();

export const auditLog = pgTable(
  "audit_log",
  {
    id: bigserial({ mode: "bigint" }).primaryKey(),
    at: timestamp({ withTimezone: true }).notNull().defaultNow(),
    actorId: uuid("actor_id").references(() => users.id),
    action: text().notNull(),
    entityType: text("entity_type").notNull(),
    entityId: uuid("entity_id"),
    meta: jsonb().notNull().default({}),
  },
  (t) => [index("audit_log_entity").on(t.entityType, t.entityId)],
).enableRLS();

export const settings = pgTable("settings", {
  key: text().primaryKey(),
  value: jsonb().$type<unknown>().notNull(),
  ...timestamps(),
}).enableRLS();

export const files = pgTable(
  "files",
  {
    id: uuid().primaryKey().defaultRandom(),
    storageKey: text("storage_key").notNull().unique(),
    mime: text({ enum: ["image/jpeg", "application/pdf"] }).notNull(),
    sizeBytes: integer("size_bytes").notNull(),
    sha256: text().notNull(),
    purpose: text({ enum: ["certificate_attachment"] }).notNull(),
    createdBy: uuid("created_by")
      .notNull()
      .references(() => users.id),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    check("files_size_check", sql`${t.sizeBytes} > 0 AND ${t.sizeBytes} <= 5242880`),
    check("files_mime_check", sql`${t.mime} IN ('image/jpeg','application/pdf')`),
    check("files_purpose_check", sql`${t.purpose} = 'certificate_attachment'`),
    check("files_hash_check", sql`${t.sha256} ~ '^[a-f0-9]{64}$'`),
  ],
).enableRLS();

export const medicalCertificates = pgTable(
  "medical_certificates",
  {
    id: uuid().primaryKey(),
    studentId: uuid("student_id")
      .notNull()
      .references(() => students.id),
    startDate: date("start_date").notNull(),
    endDate: date("end_date").notNull(),
    notes: text().notNull().default(""),
    fileId: uuid("file_id")
      .unique()
      .references(() => files.id),
    registeredBy: uuid("registered_by")
      .notNull()
      .references(() => users.id),
    requestDigest: text("request_digest").notNull(),
    deletedAt: timestamp("deleted_at", { withTimezone: true }),
    ...timestamps(),
  },
  (t) => [
    check("certificates_period_check", sql`${t.endDate} >= ${t.startDate}`),
    check("certificates_notes_check", sql`char_length(${t.notes}) <= 200`),
    index("certificates_student_period").on(t.studentId, t.startDate),
    index("certificates_period").on(t.startDate, t.endDate),
    index("certificates_active_created").on(t.createdAt).where(sql`${t.deletedAt} IS NULL`),
  ],
).enableRLS();

export const issuedDocuments = pgTable(
  "issued_documents",
  {
    id: uuid().primaryKey(),
    kind: text({
      enum: ["enrollment_declaration", "guardian_attendance_declaration", "occurrence_report"],
    }).notNull(),
    studentId: uuid("student_id")
      .notNull()
      .references(() => students.id),
    occurrenceId: uuid("occurrence_id").references(() => occurrences.id),
    issuedBy: uuid("issued_by")
      .notNull()
      .references(() => users.id),
    issuedAt: timestamp("issued_at", { withTimezone: true }).notNull(),
    verificationCode: text("verification_code").notNull().unique(),
    payload: jsonb().$type<unknown>().notNull(),
    requestDigest: text("request_digest").notNull(),
    revokedAt: timestamp("revoked_at", { withTimezone: true }),
  },
  (t) => [
    index("issued_documents_date").on(t.issuedAt),
    check(
      "issued_documents_kind_check",
      sql`${t.kind} IN ('enrollment_declaration','guardian_attendance_declaration','occurrence_report')`,
    ),
    check(
      "issued_documents_source_check",
      sql`(${t.kind} = 'occurrence_report') = (${t.occurrenceId} IS NOT NULL)`,
    ),
    check("issued_documents_code_check", sql`${t.verificationCode} ~ '^[a-f0-9]{32}$'`),
  ],
).enableRLS();
