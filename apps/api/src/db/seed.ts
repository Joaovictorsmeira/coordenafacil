import { createHash } from "node:crypto";
import { fakerPT_BR as faker } from "@faker-js/faker";
import { argon2id, hash } from "argon2";
import { eq } from "drizzle-orm";
import type { Database } from "./connection.ts";
import {
  auditLog,
  enrollments,
  occurrenceNotes,
  occurrences,
  occurrenceTypes,
  schoolClasses,
  settings,
  students,
  users,
} from "./schema.ts";

export const demoPassword = "Demo-escola-2026!";
export function seedId(key: string) {
  const bytes = createHash("sha256")
    .update(`coordenafacil-demo-v1:${key}`)
    .digest()
    .subarray(0, 16);
  bytes[6] = ((bytes[6] ?? 0) & 15) | 64;
  bytes[8] = ((bytes[8] ?? 0) & 63) | 128;
  const hex = bytes.toString("hex");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

export function legacyDemoNames() {
  faker.seed(2026);
  for (let i = 0; i < 6; i++) faker.person.fullName();
  return Array.from({ length: 120 }, () => faker.person.fullName());
}
export function demoStudentNames() {
  faker.seed(202601);
  return Array.from(
    { length: 120 },
    () => `${faker.person.firstName()} ${faker.person.lastName()}`,
  );
}

const referenceTypes = [
  { name: "Atraso", severity: "attention" },
  { name: "Indisciplina", severity: "attention" },
  { name: "Conflito entre alunos", severity: "serious" },
  { name: "Esquecimento de material", severity: "info" },
  { name: "Registro positivo", severity: "info" },
  { name: "Mal-estar/saúde", severity: "attention" },
  { name: "Outro", severity: "info" },
] as const;

export async function seedReference(db: Database) {
  await db.transaction(async (tx) => {
    await tx.execute("SELECT pg_advisory_xact_lock(48132601)");
    await tx
      .insert(occurrenceTypes)
      .values(referenceTypes.map((t) => ({ ...t })))
      .onConflictDoNothing();
    await tx
      .insert(settings)
      .values([
        { key: "school_name", value: "" },
        { key: "city", value: "" },
        { key: "direction_name", value: "" },
        { key: "timezone", value: "America/Sao_Paulo" },
        { key: "sige_enabled", value: false },
        { key: "certificate_attachment_enabled", value: false },
        { key: "dictation_enabled", value: false },
        { key: "dashboard_limits", value: { repeatThreshold: 3, overdueDays: 7 } },
        { key: "retention", value: { enabled: false, days: null } },
      ])
      .onConflictDoNothing();
  });
}

export async function seedDemo(db: Database, environment: string) {
  if (environment !== "development" && environment !== "demo") {
    throw new Error("Seed fictício recusado em produção.");
  }
  // Stable IDs and one transaction make retries safe without overwriting edited records.
  await seedReference(db);
  const passwordHash = await hash(demoPassword, { type: argon2id });
  await db.transaction(async (tx) => {
    await tx.execute("SELECT pg_advisory_xact_lock(48132601)");
    faker.seed(2026);
    const roles = [
      "direction",
      "coordination",
      "secretary",
      "teacher",
      "teacher",
      "teacher",
    ] as const;
    for (const [i, role] of roles.entries()) {
      await tx
        .insert(users)
        .values({
          id: seedId(`user-${i}`),
          name: faker.person.fullName(),
          email: `${role}${i >= 3 ? i - 2 : ""}@demo.example`,
          passwordHash,
          role,
          mustChangePassword: false,
        })
        .onConflictDoNothing();
    }
    for (let i = 0; i < 6; i++) {
      await tx
        .insert(schoolClasses)
        .values({
          id: seedId(`class-${i}`),
          name: `${6 + Math.floor(i / 2)}º ${i % 2 === 0 ? "A" : "B"}`,
          year: 2026,
          shift: "morning",
        })
        .onConflictDoNothing();
    }
    const names = demoStudentNames();
    for (let i = 0; i < 120; i++) {
      const studentId = seedId(`student-${i}`);
      await tx
        .insert(students)
        .values({
          id: studentId,
          fullName: names[i] ?? "",
          registrationNumber: `DEMO-${String(i + 1).padStart(4, "0")}`,
        })
        .onConflictDoNothing();
      if (i < 5) {
        await tx
          .insert(enrollments)
          .values({
            id: seedId(`enrollment-old-${i}`),
            studentId,
            classId: seedId(`class-${(i + 1) % 6}`),
            startDate: "2026-02-01",
            endDate: "2026-06-30",
          })
          .onConflictDoNothing();
      }
      await tx
        .insert(enrollments)
        .values({
          id: seedId(`enrollment-${i}`),
          studentId,
          classId: seedId(`class-${i % 6}`),
          startDate: i < 5 ? "2026-07-01" : "2026-02-01",
        })
        .onConflictDoNothing();
    }
    const scenarios = [
      { type: "Atraso", text: "Caso fictício de avaliação: terceiro atraso na semana." },
      {
        type: "Conflito entre alunos",
        text: "Caso fictício de avaliação: discussão no intervalo com outro aluno fictício.",
      },
      {
        type: "Mal-estar/saúde",
        text: "Caso fictício de avaliação: encaminhamento à coordenação por mal-estar.",
      },
      { type: "Registro positivo", text: "Caso fictício de avaliação: ajudou um colega." },
      {
        type: "Indisciplina",
        text: "Caso fictício de avaliação: situação grave que exige Relatório/Ata e retorno.",
      },
    ];
    for (const [i, scenario] of scenarios.entries()) {
      const type = await tx
        .select()
        .from(occurrenceTypes)
        .where(eq(occurrenceTypes.name, scenario.type));
      const typeId = type[0]?.id;
      if (!typeId) throw new Error("Missing reference type");
      const inserted = await tx
        .insert(occurrences)
        .values({
          id: seedId(`case-${i}`),
          studentId: seedId(`student-${i}`),
          typeId,
          occurredAt: new Date("2026-08-10T12:00:00Z"),
          description: scenario.text,
          createdBy: seedId("user-3"),
          assignedTo: i === 4 ? seedId("user-1") : null,
          status: i === 4 ? "in_progress" : "open",
          followUpDueDate: i === 4 ? "2026-08-17" : null,
        })
        .onConflictDoNothing()
        .returning({ id: occurrences.id });
      if (inserted.length) {
        await tx.insert(auditLog).values({
          actorId: seedId("user-3"),
          action: "occurrence.create",
          entityType: "occurrence",
          entityId: seedId(`case-${i}`),
        });
      }
    }
    const note = await tx
      .insert(occurrenceNotes)
      .values({
        id: seedId("note-4"),
        occurrenceId: seedId("case-4"),
        authorId: seedId("user-1"),
        text: "Acompanhamento fictício assumido. Aguardar o retorno combinado.",
      })
      .onConflictDoNothing()
      .returning({ id: occurrenceNotes.id });
    if (note[0]) {
      await tx.insert(auditLog).values({
        actorId: seedId("user-1"),
        action: "occurrence.note.create",
        entityType: "occurrence",
        entityId: seedId("case-4"),
      });
    }
  });
}
