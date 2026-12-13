import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { verify } from "argon2";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { readDatabaseUrl } from "../config.ts";
import { refreshDemoPresentation } from "./demo-presentation.ts";
import { migrateDatabase } from "./migrate.ts";
import * as schema from "./schema.ts";
import { searchStudents } from "./search-students.ts";
import {
  demoPassword,
  demoStudentNames,
  legacyDemoNames,
  seedDemo,
  seedId,
  seedReference,
} from "./seed.ts";

describe.each(["public", "extensions"])(
  "PostgreSQL data model, extensions in %s",
  (extensionSchema) => {
    const baseUrl = new URL(readDatabaseUrl(process.env, true));
    const admin = postgres(baseUrl.toString(), { max: 1, onnotice: () => {} });
    const name = `coordenafacil_test_${randomUUID().replaceAll("-", "")}`;
    const fixtureUrl = new URL(baseUrl);
    fixtureUrl.pathname = `/${name}`;
    const client = postgres(fixtureUrl.toString(), { max: 1, onnotice: () => {} });
    const db = drizzle(client, { schema });
    let created = false;
    let empty = false;

    beforeAll(async () => {
      await admin.unsafe(`CREATE DATABASE "${name}"`);
      created = true;
      const tables = await client`SELECT tablename FROM pg_tables WHERE schemaname='public'`;
      empty = tables.length === 0;
      if (extensionSchema === "extensions") {
        await client`CREATE SCHEMA extensions`;
        await client`CREATE EXTENSION pg_trgm WITH SCHEMA extensions`;
        await client`CREATE EXTENSION unaccent WITH SCHEMA extensions`;
      }
      await migrateDatabase(db);
    }, 120000);
    afterAll(async () => {
      await client.end();
      if (created) await admin.unsafe(`DROP DATABASE "${name}" WITH (FORCE)`);
      await admin.end();
    }, 30000);

    async function student() {
      const id = randomUUID();
      await client`INSERT INTO students(id,full_name) VALUES(${id},'Aluno Fictício')`;
      return id;
    }
    async function schoolClass() {
      const id = randomUUID();
      await client`INSERT INTO school_classes(id,name,year,shift) VALUES(${id},'Turma fictícia',2026,'morning')`;
      return id;
    }

    it("migrates an empty database and can safely run again", async () => {
      expect(empty).toBe(true);
      await migrateDatabase(db);
      const tables = await client`SELECT tablename FROM pg_tables WHERE schemaname='public'`;
      expect(tables.map((t) => t.tablename).sort()).toEqual([
        "audit_log",
        "enrollments",
        "files",
        "issued_documents",
        "login_throttles",
        "medical_certificates",
        "occurrence_notes",
        "occurrence_types",
        "occurrences",
        "school_classes",
        "sessions",
        "settings",
        "storage_deletions",
        "students",
        "usage_metrics",
        "users",
      ]);
      const indexes =
        await client`SELECT indexname FROM pg_indexes WHERE indexname IN ('occurrences_active_date','occurrences_pending_type_created','certificates_active_created')`;
      expect(indexes.map((row) => row.indexname).sort()).toEqual([
        "certificates_active_created",
        "occurrences_active_date",
        "occurrences_pending_type_created",
      ]);
      const [limits] = await client`SELECT value FROM settings WHERE key='dashboard_limits'`;
      expect(limits?.value).toEqual({ repeatThreshold: 3, overdueDays: 7 });
    });
    it("serializes migration runners on separate connections", async () => {
      const other = postgres(fixtureUrl.toString(), { max: 1, onnotice: () => {} });
      try {
        await Promise.all([migrateDatabase(db), migrateDatabase(drizzle(other, { schema }))]);
        const history = await client`SELECT id FROM drizzle.__drizzle_migrations`;
        expect(history).toHaveLength(7);
      } finally {
        await other.end();
      }
    }, 30000);
    it("rejects invalid enrollment periods and two active enrollments", async () => {
      const sid = await student(),
        cid = await schoolClass();
      await expect(
        client`INSERT INTO enrollments(student_id,class_id,start_date,end_date) VALUES(${sid},${cid},'2026-03-01','2026-02-01')`,
      ).rejects.toMatchObject({ code: "23514" });
      await client`INSERT INTO enrollments(student_id,class_id,start_date) VALUES(${sid},${cid},'2026-02-01')`;
      await expect(
        client`INSERT INTO enrollments(student_id,class_id,start_date) VALUES(${sid},${cid},'2026-03-01')`,
      ).rejects.toMatchObject({ code: "23505" });
      await client.begin(async (tx) => {
        await tx`UPDATE enrollments SET end_date='2026-06-30' WHERE student_id=${sid}`;
        await tx`INSERT INTO enrollments(student_id,class_id,start_date) VALUES(${sid},${cid},'2026-07-01')`;
      });
      const history =
        await client`SELECT end_date FROM enrollments WHERE student_id=${sid} ORDER BY start_date`;
      expect(history).toHaveLength(2);
      expect(history[0]?.end_date).not.toBeNull();
      expect(history[1]?.end_date).toBeNull();
    });
    it("enforces registration uniqueness and foreign keys", async () => {
      const registration = randomUUID();
      await client`INSERT INTO students(full_name,registration_number) VALUES('Aluno Fictício',${registration})`;
      await expect(
        client`INSERT INTO students(full_name,registration_number) VALUES('Aluno Fictício',${registration})`,
      ).rejects.toMatchObject({ code: "23505" });
      await expect(
        client`INSERT INTO enrollments(student_id,class_id,start_date) VALUES(${randomUUID()},${randomUUID()},'2026-02-01')`,
      ).rejects.toMatchObject({ code: "23503" });
    });
    it("blocks update, delete and truncate of the audit log", async () => {
      await client`INSERT INTO audit_log(action,entity_type) VALUES('test','fixture')`;
      await expect(client`UPDATE audit_log SET action='changed'`).rejects.toMatchObject({
        code: "42501",
      });
      await expect(client`DELETE FROM audit_log`).rejects.toMatchObject({ code: "42501" });
      await expect(client`TRUNCATE audit_log`).rejects.toMatchObject({ code: "42501" });
    });
    it("enables RLS without policies on every application table", async () => {
      const tables =
        await client`SELECT relname,relrowsecurity FROM pg_class c JOIN pg_namespace n ON c.relnamespace=n.oid WHERE n.nspname='public' AND c.relkind='r'`;
      expect(tables).toHaveLength(16);
      expect(tables.every((t) => t.relrowsecurity)).toBe(true);
      expect(await client`SELECT * FROM pg_policies WHERE schemaname='public'`).toHaveLength(0);
    });
    it("revokes privileges when Supabase roles exist", async () => {
      const migration = await readFile(
        new URL("./migrations/0001_security.sql", import.meta.url),
        "utf8",
      );
      const hardening = migration.slice(migration.lastIndexOf("DO $body$"));
      const rollback = new Error("rollback fixture roles");
      try {
        await client.begin(async (tx) => {
          for (const role of ["anon", "authenticated"]) {
            const exists = await tx`SELECT 1 FROM pg_roles WHERE rolname=${role}`;
            if (!exists.length) await tx.unsafe(`CREATE ROLE "${role}" NOLOGIN`);
            await tx.unsafe(`GRANT ALL ON ALL TABLES IN SCHEMA public TO "${role}"`);
          }
          await tx.unsafe(hardening);
          for (const role of ["anon", "authenticated"]) {
            const privileges =
              await tx`SELECT has_table_privilege(${role},c.oid,'SELECT,INSERT,UPDATE,DELETE') AS allowed FROM pg_class c JOIN pg_namespace n ON c.relnamespace=n.oid WHERE n.nspname='public' AND c.relkind='r'`;
            expect(privileges.every((p) => !p.allowed)).toBe(true);
          }
          throw rollback;
        });
      } catch (error) {
        if (error !== rollback) throw error;
      }
    });
    it("finds João with accents removed and a spelling error", async () => {
      const id = randomUUID();
      await client`INSERT INTO students(id,full_name) VALUES(${id},'João')`;
      for (const term of ["joao", "Joaum"]) {
        const results = await searchStudents(db, term);
        expect(results.some((s) => s.id === id)).toBe(true);
      }
    });
    it("finds a misspelled first name inside a full fictitious name and caps results", async () => {
      const ids: string[] = Array.from({ length: 24 }, () => randomUUID());
      for (const [i, id] of ids.entries()) {
        await client`INSERT INTO students(id,full_name) VALUES(${id},${`João Gabriel Exemplo Fictício ${i}`})`;
      }
      for (const term of ["JOAO", "Joaum"]) {
        const results = await searchStudents(db, term);
        expect(results).toHaveLength(20);
        expect(results.some((student) => ids.includes(student.id))).toBe(true);
        expect(
          results.every(
            (student) => Object.keys(student).sort().join() === "classId,className,fullName,id",
          ),
        ).toBe(true);
      }
    });
    it("seeds reference settings without replacing school configuration", async () => {
      await seedReference(db);
      await client`UPDATE settings SET value='true'::jsonb WHERE key='sige_enabled'`;
      await seedReference(db);
      const settings = await client`SELECT key,value FROM settings`;
      expect(settings.find((s) => s.key === "sige_enabled")?.value).toBe(true);
      expect(settings.find((s) => s.key === "certificate_attachment_enabled")?.value).toBe(false);
    });
    it("rolls back a partial fictitious seed before retrying", async () => {
      await client`CREATE FUNCTION reject_fixture_case() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'fixture failure'; END $$`;
      await client`CREATE TRIGGER reject_fixture_case BEFORE INSERT ON occurrences FOR EACH ROW EXECUTE FUNCTION reject_fixture_case()`;
      try {
        await expect(seedDemo(db, "development")).rejects.toThrow();
        expect(await client`SELECT id FROM users`).toHaveLength(0);
        expect(
          await client`SELECT id FROM students WHERE registration_number LIKE 'DEMO-%'`,
        ).toHaveLength(0);
        expect(await client`SELECT id FROM occurrences`).toHaveLength(0);
      } finally {
        await client`DROP TRIGGER reject_fixture_case ON occurrences`;
        await client`DROP FUNCTION reject_fixture_case()`;
      }
    }, 30000);
    it("seeds repeatable fictitious users, classes, students, history and five cases", async () => {
      await seedDemo(db, "development");
      const snapshot = await client`SELECT id,password_hash FROM users ORDER BY id`;
      await seedDemo(db, "demo");
      expect(await client`SELECT id,password_hash FROM users ORDER BY id`).toEqual(snapshot);
      expect(snapshot).toHaveLength(6);
      expect(await verify(snapshot[0]?.password_hash ?? "", demoPassword)).toBe(true);
      expect(
        (await client`SELECT id FROM students WHERE registration_number LIKE 'DEMO-%'`).length,
      ).toBe(120);
      const pupilNames =
        await client`SELECT full_name FROM students WHERE registration_number LIKE 'DEMO-%'`;
      expect(pupilNames.some((row) => /^(Dr\.?|Dra\.?|Sr\.?|Sra\.?)\s/u.test(row.full_name))).toBe(
        false,
      );
      expect(
        (await client`SELECT id FROM school_classes WHERE name != 'Turma fictícia'`).length,
      ).toBe(6);
      expect((await client`SELECT id FROM occurrences`).length).toBe(5);
      expect((await client`SELECT id FROM enrollments WHERE end_date IS NOT NULL`).length).toBe(6);
      expect((await client`SELECT id FROM audit_log WHERE action='occurrence.create'`).length).toBe(
        5,
      );
      await expect(seedDemo(db, "production")).rejects.toThrow("Seed fictício recusado");
    }, 30000);
    it("refreshes only unchanged legacy seed names and refuses production", async () => {
      const legacy = legacyDemoNames(),
        names = demoStudentNames();
      expect(legacy.some((name) => /^(Dr\.?|Dra\.?|Sr\.?|Sra\.?)\s/u.test(name))).toBe(true);
      const first = seedId("student-0"),
        edited = seedId("student-1"),
        removed = seedId("student-2");
      await client`UPDATE students SET full_name=${legacy[0] ?? ""} WHERE id=${first}`;
      await client`UPDATE students SET full_name='Cadastro fictício editado' WHERE id=${edited}`;
      await client`UPDATE students SET full_name='Aluno anonimizado',anonymized_at=now() WHERE id=${removed}`;
      const before = await client`SELECT count(*)::int AS total FROM occurrences`;
      expect(await refreshDemoPresentation(db, "demo")).toEqual({ updated: 1 });
      const updated = await client`SELECT full_name,updated_at FROM students WHERE id=${first}`;
      expect(updated[0]?.full_name).toBe(names[0]);
      expect((await client`SELECT full_name FROM students WHERE id=${edited}`)[0]?.full_name).toBe(
        "Cadastro fictício editado",
      );
      expect((await client`SELECT full_name FROM students WHERE id=${removed}`)[0]?.full_name).toBe(
        "Aluno anonimizado",
      );
      expect(await refreshDemoPresentation(db, "demo")).toEqual({ updated: 0 });
      expect(await client`SELECT full_name,updated_at FROM students WHERE id=${first}`).toEqual(
        updated,
      );
      expect(await client`SELECT count(*)::int AS total FROM occurrences`).toEqual(before);
      expect(
        (
          await client`SELECT id FROM audit_log WHERE action='student.update' AND entity_id=${first}`
        ).length,
      ).toBe(1);
      await expect(refreshDemoPresentation(db, "production")).rejects.toThrow(
        "Seed fictício recusado",
      );
    });
  },
);
