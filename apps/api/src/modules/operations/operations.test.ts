import { createHash, randomUUID } from "node:crypto";
import { Writable } from "node:stream";
import {
  permissionMatrix,
  type Role,
  retentionPreviewSchema,
  roleSchema,
} from "@coordenafacil/shared";
import { fakerPT_BR as faker } from "@faker-js/faker";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { createTestDatabase } from "../../../test/database.ts";
import { buildApp } from "../../app.ts";
import { hashPassword } from "../../auth/password.ts";
import { AuthService, csrfToken } from "../../auth/service.ts";
import {
  auditLog,
  files,
  issuedDocuments,
  medicalCertificates,
  occurrenceNotes,
  occurrences,
  occurrenceTypes,
  settings,
  storageDeletions,
  students,
  usageMetrics,
  users,
} from "../../db/schema.ts";
import type { FileStorage } from "../../storage/file-storage.ts";
import { PrivacyService } from "../privacy/service.ts";
import { operationsRoutes } from "./routes.ts";

describe("privacy rights, operations and minimal metrics", () => {
  let fixture: Awaited<ReturnType<typeof createTestDatabase>>,
    app: ReturnType<typeof buildApp>,
    auth: AuthService,
    passwordHash: string;
  const now = new Date("2026-12-12T02:30:00Z"),
    password = "Ficticia-segura-2026!",
    typeId = randomUUID();
  const actors = new Map<Role, { id: string; headers: Record<string, string> }>(),
    objects = new Map<string, Buffer>();
  let captured = "";
  const storage: FileStorage = {
    put: async (key, bytes) => {
      objects.set(key, bytes);
    },
    get: async (key) => {
      const bytes = objects.get(key);
      if (!bytes) throw new Error("NOT_FOUND");
      return bytes;
    },
    remove: vi.fn(async (key) => {
      objects.delete(key);
    }),
  };
  function actor(role: Role = "direction") {
    const value = actors.get(role);
    if (!value) throw new Error("MISSING_ACTOR");
    return value;
  }
  async function account(role: Role) {
    const id = randomUUID(),
      email = `${id}@demo.example`;
    await fixture.db.insert(users).values({
      id,
      email,
      name: faker.person.fullName(),
      role,
      passwordHash,
      mustChangePassword: false,
    });
    const session = await auth.login(email, password, `fixture-${id}`);
    return {
      id,
      headers: { cookie: `session=${session.token}`, "x-csrf-token": csrfToken(session.token) },
    };
  }
  async function pupil(input: Partial<typeof students.$inferInsert> = {}) {
    const id = randomUUID();
    await fixture.db.insert(students).values({ id, fullName: faker.person.fullName(), ...input });
    return id;
  }
  beforeAll(async () => {
    fixture = await createTestDatabase();
    auth = new AuthService(fixture.db, "operations-test-auth-secret-2026!!", () => now);
    passwordHash = await hashPassword(password);
    for (const role of roleSchema.options) actors.set(role, await account(role));
    await fixture.db
      .insert(occurrenceTypes)
      .values({ id: typeId, name: "Tipo fictício", severity: "attention" });
    app = buildApp("development", undefined, {
      auth,
      fileStorage: storage,
      input: {},
      logStream: new Writable({
        write(chunk, _encoding, done) {
          captured += chunk.toString();
          done();
        },
      }),
    });
    await app.ready();
  }, 120000);
  afterAll(async () => {
    if (app) await app.close();
    if (fixture) await fixture.close();
  }, 30000);
  it.each(operationsRoutes)(
    "$method $url enforces the full permission matrix and CSRF",
    async (route) => {
      const id = await pupil();
      if (route.url.endsWith("/run"))
        await fixture.db
          .insert(settings)
          .values({ key: "retention", value: { enabled: true, days: 36500 } })
          .onConflictDoUpdate({
            target: settings.key,
            set: { value: { enabled: true, days: 36500 } },
          });
      const body =
        route.url === "/api/metrics"
          ? { event: "occurrence.completed", durationMs: 1200, offline: false }
          : route.url.endsWith("/settings")
            ? { enabled: false, days: null }
            : { confirm: true };
      const request = {
        method: route.method,
        url: route.url.replace(":id", id),
        ...(route.method === "POST" ? { payload: body } : {}),
      };
      expect((await app.inject(request)).statusCode).toBe(401);
      for (const role of roleSchema.options) {
        const res = await app.inject({ ...request, headers: actor(role).headers });
        const allowed = (permissionMatrix[route.action] as readonly Role[]).includes(role);
        expect(res.statusCode, res.body).toBe(
          allowed ? (route.method === "POST" && route.url === "/api/metrics" ? 204 : 200) : 403,
        );
        if (route.method === "POST")
          expect(
            (
              await app.inject({
                ...request,
                headers: { cookie: actor(role).headers.cookie ?? "" },
              })
            ).statusCode,
          ).toBe(403);
      }
    },
  );
  async function linked(id: string, marker: string) {
    const caseId = randomUUID(),
      certId = randomUUID(),
      fileId = randomUUID(),
      key = randomUUID(),
      documentId = randomUUID(),
      bytes = Buffer.from(`FICTITIOUS_FILE_${marker}`);
    await fixture.db.insert(occurrences).values({
      id: caseId,
      studentId: id,
      typeId,
      occurredAt: now,
      createdBy: actor().id,
      description: marker,
    });
    await fixture.db
      .insert(occurrenceNotes)
      .values({ occurrenceId: caseId, authorId: actor().id, text: marker });
    objects.set(key, bytes);
    await fixture.db.insert(files).values({
      id: fileId,
      storageKey: key,
      mime: "application/pdf",
      sizeBytes: bytes.length,
      sha256: createHash("sha256").update(bytes).digest("hex"),
      purpose: "certificate_attachment",
      createdBy: actor().id,
    });
    await fixture.db.insert(medicalCertificates).values({
      id: certId,
      studentId: id,
      startDate: "2026-01-01",
      endDate: "2026-01-02",
      notes: marker,
      fileId,
      registeredBy: actor().id,
      requestDigest: "PRIVATE_DIGEST",
    });
    await fixture.db.insert(issuedDocuments).values({
      id: documentId,
      studentId: id,
      kind: "enrollment_declaration",
      issuedBy: actor().id,
      issuedAt: now,
      verificationCode: randomUUID().replaceAll("-", ""),
      requestDigest: "PRIVATE_DIGEST",
      payload: { studentName: marker, body: marker, school: { name: "Escola fictícia" } },
    });
    return { caseId, certId, fileId, key, documentId, bytes };
  }
  it("exports all linked pupil records and files without another pupil or user credentials", async () => {
    const target = await pupil(),
      other = await pupil();
    const linkedTarget = await linked(target, "ONLY_TARGET_FICTITIOUS"),
      otherData = await linked(other, "OTHER_PUPIL_FICTITIOUS");
    const response = await app.inject({
      url: `/api/privacy/students/${target}/export`,
      headers: actor().headers,
    });
    expect(response.statusCode, response.body).toBe(200);
    const value = response.json();
    expect(value.student.id).toBe(target);
    expect(value.occurrences.map((r: { id: string }) => r.id)).toEqual([linkedTarget.caseId]);
    expect(value.attachments[0].contentBase64).toBe(linkedTarget.bytes.toString("base64"));
    for (const forbidden of [
      other,
      otherData.caseId,
      "OTHER_PUPIL_FICTITIOUS",
      "passwordHash",
      "PRIVATE_DIGEST",
      "storageKey",
    ])
      expect(response.body).not.toContain(forbidden);
    const pdf = await app.inject({
      url: `/api/privacy/students/${target}/export?format=pdf`,
      headers: actor().headers,
    });
    expect(pdf.statusCode, pdf.body).toBe(200);
    expect(pdf.rawPayload.subarray(0, 4).toString()).toBe("%PDF");
    expect(pdf.headers["content-disposition"]).toContain(target);
    expect(pdf.headers["cache-control"]).toContain("no-store");
  });
  it("irreversibly scrubs texts, snapshots, attachments and identity while retaining audit history", async () => {
    const target = await pupil({
        guardianName: "PRIVATE_FICTITIOUS_GUARDIAN",
        guardianPhone: "00000000000",
        registrationNumber: randomUUID(),
      }),
      data = await linked(target, "ERASE_FICTITIOUS_CONTENT");
    const before = await fixture.db.select().from(auditLog);
    const result = await app.inject({
      method: "POST",
      url: `/api/privacy/students/${target}/anonymize`,
      headers: actor().headers,
      payload: { confirm: true },
    });
    expect(result.statusCode, result.body).toBe(200);
    expect(result.json()).toEqual({ anonymized: true, pendingFiles: 0 });
    expect(objects.has(data.key)).toBe(false);
    const exported = await app.inject({
      url: `/api/privacy/students/${target}/export`,
      headers: actor().headers,
    });
    for (const marker of [
      "PRIVATE_FICTITIOUS_GUARDIAN",
      "ERASE_FICTITIOUS_CONTENT",
      "PRIVATE_DIGEST",
    ])
      expect(exported.body).not.toContain(marker);
    expect(exported.json().student).toMatchObject({
      fullName: "Aluno anonimizado",
      active: false,
      registrationNumber: null,
      guardianName: null,
      guardianPhone: null,
    });
    expect(exported.json().notes[0].text).toBe("");
    expect(exported.json().documents[0].revokedAt).not.toBeNull();
    expect(exported.json().attachments).toEqual([]);
    const after = await fixture.db.select().from(auditLog);
    for (const event of before) expect(after).toContainEqual(event);
    expect(after.some((e) => e.action === "student.anonymize" && e.entityId === target)).toBe(true);
    await expect(
      fixture.db
        .update(students)
        .set({ fullName: faker.person.fullName(), active: true })
        .where(eq(students.id, target)),
    ).rejects.toThrow();
    await expect(
      fixture.db
        .update(occurrences)
        .set({ description: "REIDENTIFICATION" })
        .where(eq(occurrences.id, data.caseId)),
    ).rejects.toThrow();
    await expect(
      fixture.db
        .update(issuedDocuments)
        .set({ payload: { studentName: "REIDENTIFICATION" } })
        .where(eq(issuedDocuments.id, data.documentId)),
    ).rejects.toThrow();
    expect(
      (
        await app.inject({
          method: "POST",
          url: `/api/privacy/students/${target}/anonymize`,
          headers: actor().headers,
          payload: { confirm: true },
        })
      ).statusCode,
    ).toBe(200);
  });
  it("keeps failed external deletion in a durable queue and can finish it later", async () => {
    const target = await pupil(),
      data = await linked(target, "QUEUED_FICTITIOUS_CONTENT");
    vi.mocked(storage.remove).mockRejectedValueOnce(new Error("STORAGE_UNAVAILABLE"));
    const result = await app.inject({
      method: "POST",
      url: `/api/privacy/students/${target}/anonymize`,
      headers: actor().headers,
      payload: { confirm: true },
    });
    expect(result.statusCode).toBe(200);
    expect(result.json().pendingFiles).toBe(1);
    expect(await fixture.db.select().from(storageDeletions)).toHaveLength(1);
    const retry = await app.inject({
      method: "POST",
      url: "/api/privacy/storage-cleanup",
      headers: actor().headers,
      payload: { confirm: true },
    });
    expect(retry.json()).toEqual({ pendingFiles: 0 });
    expect(objects.has(data.key)).toBe(false);
  });
  it("requires explicit confirmation and rolls back erasure if the audit fails", async () => {
    const target = await pupil();
    expect(
      (
        await app.inject({
          method: "POST",
          url: `/api/privacy/students/${target}/anonymize`,
          headers: actor().headers,
          payload: { confirm: false },
        })
      ).statusCode,
    ).toBe(400);
    await fixture.client`CREATE FUNCTION fail_privacy_audit() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'FIXTURE'; END $$`;
    await fixture.client`CREATE TRIGGER fail_privacy_audit BEFORE INSERT ON audit_log FOR EACH ROW EXECUTE FUNCTION fail_privacy_audit()`;
    try {
      expect(
        (
          await app.inject({
            method: "POST",
            url: `/api/privacy/students/${target}/anonymize`,
            headers: actor().headers,
            payload: { confirm: true },
          })
        ).statusCode,
      ).toBe(500);
      const [row] = await fixture.db.select().from(students).where(eq(students.id, target));
      expect(row?.anonymizedAt).toBeNull();
      expect(row?.active).toBe(true);
    } finally {
      await fixture.client`DROP TRIGGER fail_privacy_audit ON audit_log`;
      await fixture.client`DROP FUNCTION fail_privacy_audit()`;
    }
  });
  it("reports the committed erasure even if cleanup cannot query the database after commit", async () => {
    const target = await pupil(),
      data = await linked(target, "COMMITTED_FICTITIOUS_ERASURE");
    const service = new PrivacyService(fixture.db, storage, () => now);
    const select = vi.spyOn(fixture.db, "select").mockImplementationOnce(() => {
      throw new Error("FIXTURE_CLEANUP_UNAVAILABLE");
    });
    try {
      expect(await service.anonymize({ id: actor().id, role: "direction" }, target)).toEqual({
        anonymized: true,
        pendingFiles: 1,
      });
    } finally {
      select.mockRestore();
    }
    expect(
      (await fixture.db.select().from(students).where(eq(students.id, target)))[0]?.anonymizedAt,
    ).not.toBeNull();
    expect(objects.has(data.key)).toBe(true);
    expect(await service.cleanup({ id: actor().id, role: "direction" })).toEqual({
      pendingFiles: 0,
    });
  });
  it("keeps retention disabled by default and uses a strict school-day boundary for inactive pupils", async () => {
    await fixture.db
      .update(settings)
      .set({ value: { enabled: false, days: null } })
      .where(eq(settings.key, "retention"));
    const read = () => app.inject({ url: "/api/privacy/retention", headers: actor().headers });
    expect(retentionPreviewSchema.parse((await read()).json()).settings).toEqual({
      enabled: false,
      days: null,
    });
    expect(
      (
        await app.inject({
          method: "POST",
          url: "/api/privacy/retention/run",
          headers: actor().headers,
          payload: { confirm: true },
        })
      ).statusCode,
    ).toBe(409);
    const old = await pupil({ active: false, updatedAt: new Date("2026-12-04T02:59:59.999Z") });
    const exact = await pupil({ active: false, updatedAt: new Date("2026-12-04T03:00:00Z") });
    const active = await pupil({ active: true, updatedAt: new Date("2026-01-01T00:00:00Z") });
    await app.inject({
      method: "POST",
      url: "/api/privacy/retention/settings",
      headers: actor().headers,
      payload: { enabled: true, days: 7 },
    });
    expect(retentionPreviewSchema.parse((await read()).json()).eligible).toBe(1);
    const result = await app.inject({
      method: "POST",
      url: "/api/privacy/retention/run",
      headers: actor().headers,
      payload: { confirm: true },
    });
    expect(result.json().processed).toBe(1);
    for (const id of [exact, active])
      expect(
        (await fixture.db.select().from(students).where(eq(students.id, id)))[0]?.anonymizedAt,
      ).toBeNull();
    expect(
      (await fixture.db.select().from(students).where(eq(students.id, old)))[0]?.anonymizedAt,
    ).not.toBeNull();
    await fixture.db
      .update(settings)
      .set({ value: { enabled: false, days: null } })
      .where(eq(settings.key, "retention"));
  });
  it("filters the audit by actor, action and school date and does not expose metadata contents", async () => {
    const response = await app.inject({
      url: `/api/audit?actorId=${actor().id}&action=student.anonymize&from=2026-01-01&to=2027-01-01`,
      headers: actor().headers,
    });
    expect(response.statusCode).toBe(200);
    expect(response.json().items.length).toBeGreaterThan(0);
    for (const item of response.json().items) {
      expect(item.actorId).toBe(actor().id);
      expect(item.action).toBe("student.anonymize");
      expect(item).not.toHaveProperty("meta");
    }
  });
  it("accepts only minimal metrics with the authenticated role and exports safe CSV", async () => {
    for (const extra of [
      { studentId: randomUUID() },
      { text: "PRIVATE_FREE_TEXT" },
      { role: "direction" },
    ])
      expect(
        (
          await app.inject({
            method: "POST",
            url: "/api/metrics",
            headers: actor("coordination").headers,
            payload: { event: "occurrence.completed", durationMs: 2500, offline: true, ...extra },
          })
        ).statusCode,
      ).toBe(400);
    expect(
      (
        await app.inject({
          method: "POST",
          url: "/api/metrics",
          headers: actor("coordination").headers,
          payload: { event: "occurrence.completed", durationMs: 2500, offline: true },
        })
      ).statusCode,
    ).toBe(204);
    const rows = await fixture.db.select().from(usageMetrics);
    expect(
      rows.every((r) => Object.keys(r).sort().join(",") === "at,durationMs,event,id,offline,role"),
    ).toBe(true);
    const csv = await app.inject({ url: "/api/metrics/export", headers: actor().headers });
    expect(csv.statusCode).toBe(200);
    expect(csv.body).toContain("occurrence.completed,coordination,2500,true");
    expect(csv.body).not.toContain(actor().id);
    expect(csv.body).not.toContain("PRIVATE_FREE_TEXT");
    expect(captured).not.toContain("PRIVATE_FREE_TEXT");
  });
  it("enforces rate limits and browser security headers", async () => {
    const newActor = await account("teacher");
    let last = 0;
    for (let i = 0; i < 11; i++)
      last = (
        await app.inject({
          method: "POST",
          url: "/api/metrics",
          remoteAddress: `192.0.2.83`,
          headers: newActor.headers,
          payload: { event: "occurrence.completed", durationMs: 1, offline: false },
        })
      ).statusCode;
    expect(last).toBe(429);
    const response = await app.inject("/health");
    expect(response.headers["x-content-type-options"]).toBe("nosniff");
    expect(response.headers["content-security-policy"]).toContain("default-src 'self'");
    expect(response.headers["strict-transport-security"]).toBeTruthy();
  });
});
