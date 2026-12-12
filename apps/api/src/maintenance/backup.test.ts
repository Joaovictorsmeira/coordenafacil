import { createHash, randomUUID } from "node:crypto";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve, sep } from "node:path";
import { fakerPT_BR as faker } from "@faker-js/faker";
import postgres from "postgres";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createTestDatabase } from "../../test/database.ts";
import {
  auditLog,
  enrollments,
  files,
  issuedDocuments,
  medicalCertificates,
  occurrenceNotes,
  occurrences,
  occurrenceTypes,
  schoolClasses,
  students,
  usageMetrics,
  users,
} from "../db/schema.ts";
import { createBackup, restoreBackup } from "./backup.ts";
import { LocalBackupStorage, SupabaseBackupStorage } from "./backup-storage.ts";

describe("encrypted database and file backups", () => {
  let fixture: Awaited<ReturnType<typeof createTestDatabase>>,
    directory: string,
    targetUrl: string,
    admin: postgres.Sql;
  const name = `coordenafacil_test_restore_${randomUUID().replaceAll("-", "")}`,
    password = "Fictitious-backup-passphrase-2026!",
    studentId = randomUUID(),
    fileKey = randomUUID(),
    image = Buffer.from("FICTITIOUS_PRIVATE_FILE_CONTENT");
  const container =
    process.env.BACKUP_PG_CONTAINER ??
    (process.platform === "win32" ? "coordenafacil-db-1" : undefined);
  const tools = container ? { container } : {};
  beforeAll(async () => {
    fixture = await createTestDatabase();
    directory = await mkdtemp(join(tmpdir(), "coordenafacil-backup-test-"));
    admin = postgres(fixture.url, { max: 1, onnotice: () => {} });
    await admin.unsafe(`CREATE DATABASE "${name}"`);
    const url = new URL(fixture.url);
    url.pathname = `/${name}`;
    targetUrl = url.toString();
    await fixture.db.insert(students).values({ id: studentId, fullName: faker.person.fullName() });
    const actor = randomUUID(),
      fileId = randomUUID(),
      typeId = randomUUID(),
      caseId = randomUUID(),
      classId = randomUUID();
    await fixture.db.insert(users).values({
      id: actor,
      name: faker.person.fullName(),
      email: `${actor}@demo.example`,
      passwordHash: "fixture-only-not-a-credential",
      role: "direction",
    });
    await fixture.db.insert(files).values({
      id: fileId,
      storageKey: fileKey,
      mime: "application/pdf",
      sizeBytes: image.length,
      sha256: createHash("sha256").update(image).digest("hex"),
      purpose: "certificate_attachment",
      createdBy: actor,
    });
    await fixture.db
      .insert(occurrenceTypes)
      .values({ id: typeId, name: "Tipo fictício para recuperação", severity: "attention" });
    await fixture.db
      .insert(occurrences)
      .values({
        id: caseId,
        studentId,
        typeId,
        occurredAt: new Date(),
        createdBy: actor,
        description: "Relato fictício completo para conferir a recuperação.",
      });
    await fixture.db
      .insert(occurrenceNotes)
      .values({
        occurrenceId: caseId,
        authorId: actor,
        text: "Anotação fictícia para conferir a recuperação.",
      });
    await fixture.db
      .insert(medicalCertificates)
      .values({
        id: randomUUID(),
        studentId,
        startDate: "2026-01-01",
        endDate: "2026-01-02",
        registeredBy: actor,
        fileId,
        requestDigest: "fixture-only",
      });
    await fixture.db
      .insert(issuedDocuments)
      .values({
        id: randomUUID(),
        studentId,
        kind: "enrollment_declaration",
        issuedBy: actor,
        issuedAt: new Date(),
        verificationCode: randomUUID().replaceAll("-", ""),
        requestDigest: "fixture-only",
        payload: {
          body: "Documento fictício de ensaio.",
          studentName: "Aluno fictício",
          school: { name: "Escola fictícia" },
        },
      });
    await fixture.db
      .insert(schoolClasses)
      .values({ id: classId, name: "Turma fictícia", year: 2026, shift: "morning" });
    await fixture.db.insert(enrollments).values({ studentId, classId, startDate: "2026-01-01" });
    await fixture.db
      .insert(auditLog)
      .values({
        actorId: actor,
        action: "student.view",
        entityType: "student",
        entityId: studentId,
      });
    await fixture.db
      .insert(usageMetrics)
      .values({
        event: "occurrence.completed",
        role: "direction",
        durationMs: 1200,
        offline: false,
      });
    await new LocalBackupStorage(join(directory, "source-files")).put(
      { group: "certificates", key: fileKey, mime: "application/pdf" },
      image,
    );
  }, 120000);
  afterAll(async () => {
    if (admin) {
      await admin.unsafe(`DROP DATABASE IF EXISTS "${name}" WITH (FORCE)`);
      await admin.end();
    }
    if (fixture) await fixture.close();
    if (directory) {
      const target = resolve(directory);
      if (!target.startsWith(`${resolve(tmpdir())}${sep}coordenafacil-backup-test-`))
        throw new Error("INVALID_TEMP_PATH");
      await rm(target, { recursive: true, force: true });
    }
  }, 30000);
  it("round trips into a new database with matching records, files, RLS and immutable auditing", async () => {
    const path = join(directory, "roundtrip.cfbackup"),
      storage = new LocalBackupStorage(join(directory, "source-files"));
    expect(
      await createBackup({
        url: fixture.url,
        ...tools,
        storage,
        destination: path,
        password,
        applicationStopped: true,
      }),
    ).toEqual({ objects: 1 });
    const ciphertext = await readFile(path);
    expect(ciphertext.subarray(0, 4).toString()).toBe("CFB1");
    expect(ciphertext.includes(image)).toBe(false);
    expect(ciphertext.toString()).not.toContain(studentId);
    const restoredStorage = new LocalBackupStorage(join(directory, "restored-files"));
    expect(
      await restoreBackup({
        url: targetUrl,
        ...tools,
        storage: restoredStorage,
        source: path,
        password,
        applicationStopped: true,
      }),
    ).toEqual({ objects: 1 });
    const target = postgres(targetUrl, { max: 1, onnotice: () => {} });
    try {
      for (const table of [
        "users",
        "students",
        "files",
        "occurrences",
        "occurrence_notes",
        "medical_certificates",
        "issued_documents",
        "school_classes",
        "enrollments",
        "audit_log",
        "usage_metrics",
        "storage_deletions",
        "settings",
        "sessions",
        "login_throttles",
        "occurrence_types",
      ]) {
        const query = `SELECT row_to_json(t)::text AS row FROM public."${table}" t ORDER BY row_to_json(t)::text`;
        expect(await target.unsafe(query)).toEqual(await fixture.client.unsafe(query));
      }
      expect(await target`SELECT id,full_name FROM students ORDER BY id`).toEqual(
        await fixture.client`SELECT id,full_name FROM students ORDER BY id`,
      );
      expect(await target`SELECT row_to_json(f)::text AS row FROM files f ORDER BY id`).toEqual(
        await fixture.client`SELECT row_to_json(f)::text AS row FROM files f ORDER BY id`,
      );
      expect(
        await restoredStorage.get({ group: "certificates", key: fileKey, mime: "application/pdf" }),
      ).toEqual(image);
      const tables =
        await target`SELECT relrowsecurity FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='public' AND c.relkind='r'`;
      expect(tables).toHaveLength(16);
      expect(tables.every((r) => r.relrowsecurity)).toBe(true);
      await target`INSERT INTO audit_log(action,entity_type) VALUES('audit.view','audit')`;
      await expect(target`DELETE FROM audit_log`).rejects.toThrow();
    } finally {
      await target.end();
    }
    await expect(
      restoreBackup({
        url: targetUrl,
        ...tools,
        storage: restoredStorage,
        source: path,
        password,
        applicationStopped: true,
      }),
    ).rejects.toThrow("RESTORE_EMPTY_DATABASE_REQUIRED");
  }, 120000);
  it("refuses a wrong key or modified archive before touching a database", async () => {
    const path = join(directory, "roundtrip.cfbackup"),
      storage = new LocalBackupStorage(join(directory, "unused-files"));
    await expect(
      restoreBackup({
        url: targetUrl,
        ...tools,
        storage,
        source: path,
        password: "Another-fictitious-password",
        applicationStopped: true,
      }),
    ).rejects.toThrow();
    const changed = Buffer.from(await readFile(path));
    const offset = Math.floor(changed.length / 2);
    changed[offset] = (changed[offset] ?? 0) ^ 1;
    const tampered = join(directory, "tampered.cfbackup");
    await writeFile(tampered, changed);
    await expect(
      restoreBackup({
        url: targetUrl,
        ...tools,
        storage,
        source: tampered,
        password,
        applicationStopped: true,
      }),
    ).rejects.toThrow();
    expect(await storage.list()).toEqual([]);
  });
  it("requires a maintenance window and refuses overwrite of an existing backup", async () => {
    const options = {
      url: fixture.url,
      ...tools,
      storage: new LocalBackupStorage(join(directory, "source-files")),
      destination: join(directory, "roundtrip.cfbackup"),
      password,
      applicationStopped: false,
    };
    await expect(createBackup(options)).rejects.toThrow("BACKUP_MAINTENANCE_REQUIRED");
    await expect(createBackup({ ...options, applicationStopped: true })).rejects.toThrow();
  }, 120000);
  it("backs up private Supabase objects with their content type and refuses public buckets", async () => {
    const calls: string[] = [];
    const fetcher: typeof fetch = async (input, options) => {
      const path = new URL(input instanceof Request ? input.url : input).pathname;
      calls.push(path);
      if (path.includes("bucket/")) return Response.json({ public: false });
      if (path.includes("object/list")) {
        const body = JSON.parse(String(options?.body));
        return Response.json(
          body.prefix === ""
            ? [{ name: "certificates" }]
            : [{ name: fileKey, metadata: { mimetype: "application/pdf" } }],
        );
      }
      return new Response(new Uint8Array(image));
    };
    const storage = new SupabaseBackupStorage(
      new URL("https://backup-fixture.supabase.co"),
      "sb_secret_fictitious_backup_key",
      { certificates: "fixture-files" },
      fetcher,
    );
    const objects = await storage.list();
    expect(objects).toEqual([{ group: "certificates", key: fileKey, mime: "application/pdf" }]);
    expect(
      await storage.get(
        objects[0] ?? { group: "certificates", key: fileKey, mime: "application/pdf" },
      ),
    ).toEqual(image);
    expect(calls.some((p) => p.includes("/object/authenticated/fixture-files/certificates/"))).toBe(
      true,
    );
    const exposed = new SupabaseBackupStorage(
      new URL("https://backup-fixture.supabase.co"),
      "sb_secret_fictitious_backup_key",
      { certificates: "fixture-files" },
      async () => Response.json({ public: true }),
    );
    await expect(exposed.list()).rejects.toThrow();
  });
});
