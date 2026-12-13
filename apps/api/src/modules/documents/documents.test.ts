import { randomUUID } from "node:crypto";
import { crc32 } from "node:zlib";
import {
  type DocumentInput,
  documentInputSchema,
  documentPreviewSchema,
  documentSummarySchema,
  documentVerificationSchema,
  permissionMatrix,
  type Role,
  roleSchema,
} from "@coordenafacil/shared";
import { PDFParse } from "pdf-parse";
import QRCode from "qrcode";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createTestDatabase } from "../../../test/database.ts";
import { buildApp } from "../../app.ts";
import { AuthService, csrfToken } from "../../auth/service.ts";
import { demoPassword, seedDemo } from "../../db/seed.ts";
import type { PolicyUser } from "../../policies/index.ts";
import type { LogoStore } from "./logo-store.ts";
import { renderDocument } from "./pdf.ts";
import { documentRoutes } from "./routes.ts";
import { DocumentService } from "./service.ts";

describe("document issuance, snapshots, public verification and authorization", () => {
  let fixture: Awaited<ReturnType<typeof createTestDatabase>>,
    app: ReturnType<typeof buildApp>,
    service: DocumentService;
  let studentId: string, occurrenceId: string;
  const actors = new Map<Role, PolicyUser & { headers: Record<string, string> }>();
  let clock = new Date("2026-12-08T15:00:00Z");
  const logoObjects = new Map<string, Buffer>();
  const logoStore: LogoStore = {
    async put(id, bytes) {
      logoObjects.set(id, Buffer.from(bytes));
    },
    async get(id) {
      const value = logoObjects.get(id);
      if (!value) throw new Error("Missing fixture logo");
      return value;
    },
    async remove(id) {
      logoObjects.delete(id);
    },
  };
  const actor = (role: Role = "coordination") => {
    const value = actors.get(role);
    if (!value) throw new Error("Missing actor");
    return value;
  };
  const input = (): DocumentInput => ({
    id: randomUUID(),
    kind: "enrollment_declaration",
    studentId,
  });
  const report = (): DocumentInput => ({
    id: randomUUID(),
    kind: "occurrence_report",
    occurrenceId,
    additionalText: "Ação de acompanhamento e orientação à família.",
  });
  beforeAll(async () => {
    fixture = await createTestDatabase();
    await seedDemo(fixture.db, "development");
    const auth = new AuthService(fixture.db, "document-test-auth-secret-2026!");
    app = buildApp("development", undefined, { auth });
    service = new DocumentService(
      fixture.db,
      "development",
      "http://127.0.0.1:3000",
      () => clock,
      logoStore,
    );
    for (const role of roleSchema.options) {
      const [user] =
        await fixture.client`SELECT id,email FROM users WHERE role=${role} ORDER BY email LIMIT 1`;
      if (!user) throw new Error("Missing fake user");
      const session = await auth.login(user.email, demoPassword, "document-test");
      actors.set(role, {
        id: user.id,
        role,
        headers: { cookie: `session=${session.token}`, "x-csrf-token": csrfToken(session.token) },
      });
    }
    const [student] =
      await fixture.client`SELECT student_id FROM enrollments WHERE end_date IS NULL LIMIT 1`;
    const [occurrence] = await fixture.client`SELECT id FROM occurrences LIMIT 1`;
    studentId = student?.student_id;
    occurrenceId = occurrence?.id;
    await app.ready();
  }, 120000);
  afterAll(async () => {
    if (app) await app.close();
    if (fixture) await fixture.close();
  }, 30000);
  async function issue(value = input(), user = actor()) {
    const preview = await service.preview(user, value);
    return { issued: await service.issue(user, value, preview.reviewToken), preview, input: value };
  }
  async function text(buffer: Buffer) {
    const parser = new PDFParse({ data: new Uint8Array(buffer) });
    try {
      return (await parser.getText()).text;
    } finally {
      await parser.destroy();
    }
  }
  for (const route of documentRoutes.filter((r) => r.action !== "document.verify")) {
    it(`${route.method} ${route.url} enforces every role and missing session`, async () => {
      const missing = await app.inject({
        method: route.method,
        url: route.url.replace(":id", randomUUID()),
        ...(route.method === "POST" ? { payload: {} } : {}),
      });
      expect(missing.statusCode).toBe(401);
      for (const role of roleSchema.options) {
        const user = actor(role),
          value = input(),
          created = await issue();
        let payload: object = {};
        if (route.url.endsWith("/settings"))
          payload = await service.getSettings(actor("direction"));
        if (route.url.endsWith("/preview")) payload = value;
        if (route.url.endsWith("/issue")) {
          const preview =
            role === "teacher"
              ? { reviewToken: "unavailable" }
              : documentPreviewSchema.parse(
                  (
                    await app.inject({
                      method: "POST",
                      url: "/api/documents/preview",
                      headers: user.headers,
                      payload: value,
                    })
                  ).json(),
                );
          payload = { input: value, reviewToken: preview.reviewToken };
        }
        const response = await app.inject({
          method: route.method,
          url: route.url.replace(":id", created.issued.id),
          headers: user.headers,
          ...(route.method === "POST" ? { payload } : {}),
        });
        const allowed = (permissionMatrix[route.action] as readonly string[]).includes(role);
        expect(response.statusCode, `${role}: ${route.url}`).toBe(
          allowed
            ? route.url.endsWith("/revoke")
              ? 204
              : route.url.endsWith("/issue")
                ? 201
                : 200
            : 403,
        );
        if (allowed && route.url.endsWith("/issue"))
          expect(documentSummarySchema.safeParse(response.json()).success).toBe(true);
      }
    });
  }
  it.each(roleSchema.options)(
    "enforces every document model for %s at preview, issue and reprint",
    async (role) => {
      const values: DocumentInput[] = [
        input(),
        {
          id: randomUUID(),
          kind: "guardian_attendance_declaration",
          studentId,
          guardianName: "Responsável Fictício",
          attendanceDate: "2026-12-08",
          startTime: "08:00",
          endTime: "09:00",
        },
        report(),
      ];
      for (const value of values) {
        const allowed =
          role !== "teacher" && (value.kind !== "occurrence_report" || role !== "secretary");
        const created = await issue(value);
        const fresh = { ...value, id: randomUUID() };
        const preview = await app.inject({
          method: "POST",
          url: "/api/documents/preview",
          headers: actor(role).headers,
          payload: fresh,
        });
        expect(preview.statusCode).toBe(allowed ? 200 : 403);
        const issued = await app.inject({
          method: "POST",
          url: "/api/documents/issue",
          headers: actor(role).headers,
          payload: {
            input: fresh,
            reviewToken: allowed
              ? documentPreviewSchema.parse(preview.json()).reviewToken
              : "unavailable",
          },
        });
        expect(issued.statusCode).toBe(allowed ? 201 : 403);
        const pdf = await app.inject({
          url: `/api/documents/${created.issued.id}/pdf`,
          headers: actor(role).headers,
        });
        expect(pdf.statusCode).toBe(allowed ? 200 : 403);
      }
    },
  );
  it("generates valid accented A4 PDFs, embedded fonts and an Ata under 1 MB", async () => {
    const { issued, preview } = await issue(report());
    const buffer = await service.pdf(actor(), issued.id);
    expect(buffer.subarray(0, 5).toString()).toBe("%PDF-");
    expect(buffer.length).toBeLessThan(1000000);
    expect(buffer.toString("latin1")).toMatch(/\/FontFile[23]?/);
    const extracted = await text(buffer);
    expect(extracted).toContain("Relatório/Ata de ocorrência");
    expect(extracted).toContain("MODELO PROVISÓRIO");
    expect(extracted).toContain("Escola Coordena Fácil");
    expect(extracted).toContain("Exemplar de teste");
    expect(extracted).toContain("Sem validade escolar");
    expect(extracted).toContain("orientação à família");
    expect(extracted).toContain("dezembro de 2026");
    expect(extracted).toContain(preview.snapshot.code);
    expect(preview.snapshot.verificationUrl).toBe(
      `http://127.0.0.1:3000/verify/${preview.snapshot.code}`,
    );
  });
  it("returns exactly four public fields without student identity, including revoked and missing codes", async () => {
    const { issued, preview } = await issue();
    const response = await app.inject(`/api/verify/${preview.snapshot.code}`);
    expect(response.statusCode).toBe(200);
    expect(response.headers["cache-control"]).toBe("no-store");
    expect(documentVerificationSchema.parse(response.json()).status).toBe("valid");
    expect(Object.keys(response.json()).sort()).toEqual([
      "issuedAt",
      "kind",
      "schoolName",
      "status",
    ]);
    expect(response.body).not.toContain(preview.snapshot.studentName);
    expect(response.body).not.toContain(studentId);
    await service.revoke(actor(), issued.id);
    expect((await app.inject(`/api/verify/${preview.snapshot.code}`)).json().status).toBe(
      "revoked",
    );
    expect((await app.inject(`/api/verify/${"f".repeat(32)}`)).statusCode).toBe(404);
    await expect(service.pdf(actor(), issued.id)).rejects.toMatchObject({
      code: "DOCUMENT_REVOKED",
    });
  });
  it("preserves identical reprinted text after settings, student and source changes", async () => {
    const { issued, preview } = await issue(report());
    const before = await text(await service.pdf(actor(), issued.id));
    const config = await service.getSettings(actor("direction"));
    await service.saveSettings(actor("direction"), {
      ...config,
      name: "Escola Fictícia Alterada",
      templates: { ...config.templates, occurrence_report: "Texto alterado: {{relato}}" },
    });
    await fixture.client`UPDATE students SET full_name='Identidade Fictícia Alterada' WHERE id=(SELECT student_id FROM issued_documents WHERE id=${issued.id})`;
    await fixture.client`UPDATE occurrences SET description='Relato posterior' WHERE id=${occurrenceId}`;
    expect(await text(await service.pdf(actor(), issued.id))).toBe(before);
    expect(before).toContain(preview.snapshot.studentName);
    await service.saveSettings(actor("direction"), config);
  });
  it("issues unique codes and repeats an uncertain save without duplication", async () => {
    const value = input(),
      preview = await service.preview(actor(), value);
    const rows = await Promise.all([
      service.issue(actor(), value, preview.reviewToken),
      service.issue(actor(), value, preview.reviewToken),
    ]);
    expect(rows[0]?.id).toBe(rows[1]?.id);
    const other = await issue();
    expect(other.preview.snapshot.code).not.toBe(preview.snapshot.code);
    const [count] =
      await fixture.client`SELECT count(*)::int AS n FROM audit_log WHERE entity_id=${value.id} AND action='document.issue'`;
    expect(count?.n).toBe(1);
    await expect(
      service.issue(actor("direction"), value, preview.reviewToken),
    ).rejects.toMatchObject({ code: "DOCUMENT_CONFLICT" });
  });
  it("requires a current review bound to actor, content and source", async () => {
    const value = input(),
      preview = await service.preview(actor(), value);
    await expect(
      service.issue(actor("direction"), value, preview.reviewToken),
    ).rejects.toMatchObject({ code: "DOCUMENT_REVIEW_REQUIRED" });
    await expect(
      service.issue(actor(), { ...value, id: randomUUID() }, preview.reviewToken),
    ).rejects.toMatchObject({ code: "DOCUMENT_REVIEW_REQUIRED" });
    clock = new Date(clock.getTime() + 900001);
    await expect(service.issue(actor(), value, preview.reviewToken)).rejects.toMatchObject({
      code: "DOCUMENT_REVIEW_REQUIRED",
    });
    clock = new Date("2026-12-08T15:00:00Z");
    await service.saveSettings(actor("direction"), {
      ...(await service.getSettings(actor("direction"))),
      header: "Novo cabeçalho",
    });
    await expect(service.issue(actor(), value, preview.reviewToken)).rejects.toMatchObject({
      code: "DOCUMENT_REVIEW_REQUIRED",
    });
  });
  it("prevents modifying or deleting issued snapshots and reversing revocation", async () => {
    const { issued } = await issue();
    await expect(
      fixture.client`UPDATE issued_documents SET payload='{}'::jsonb WHERE id=${issued.id}`,
    ).rejects.toThrow("immutable");
    await expect(
      fixture.client`DELETE FROM issued_documents WHERE id=${issued.id}`,
    ).rejects.toThrow("immutable");
    await service.revoke(actor(), issued.id);
    await expect(
      fixture.client`UPDATE issued_documents SET revoked_at=NULL WHERE id=${issued.id}`,
    ).rejects.toThrow("immutable");
  });
  it("keeps secretariat lists free from occurrence reports", async () => {
    await issue(report());
    const list = await service.list(actor("secretary"), 1);
    expect(list.items.every((row) => row.kind !== "occurrence_report")).toBe(true);
  });
  it("validates templates, date periods and bounded PNG logos, stripping metadata", async () => {
    const config = await service.getSettings(actor("direction"));
    await expect(
      service.saveSettings(actor("direction"), {
        ...config,
        logoBase64: Buffer.from("<svg/>").toString("base64"),
      }),
    ).rejects.toMatchObject({ code: "INVALID_INPUT" });
    const png = await QRCode.toBuffer("logo-ficticio", { width: 100 });
    const metadata = Buffer.from("Comment\0fictitious-location");
    const chunk = Buffer.alloc(metadata.length + 12);
    chunk.writeUInt32BE(metadata.length);
    chunk.write("tEXt", 4);
    metadata.copy(chunk, 8);
    chunk.writeUInt32BE(crc32(chunk.subarray(4, -4)), chunk.length - 4);
    const withMetadata = Buffer.concat([png.subarray(0, -12), chunk, png.subarray(-12)]);
    const saved = await service.saveSettings(actor("direction"), {
      ...config,
      logoBase64: withMetadata.toString("base64"),
    });
    expect(saved.logoBase64).toBeNull();
    expect(saved.logo).not.toBeNull();
    const logo = await logoStore.get(saved.logo?.id ?? "");
    expect(logo.includes(metadata)).toBe(false);
    const [stored] = await fixture.client`SELECT value FROM settings WHERE key='document_settings'`;
    expect(stored?.value.logoBase64).toBeNull();
    const oversizedPixels = Buffer.from(png);
    oversizedPixels.writeUInt32BE(1201, 16);
    for (const bad of [oversizedPixels, png.subarray(0, 40), Buffer.alloc(128001)]) {
      await expect(
        service.saveSettings(actor("direction"), { ...config, logoBase64: bad.toString("base64") }),
      ).rejects.toMatchObject({ code: "INVALID_INPUT" });
    }
    const preview = await service.preview(actor(), input());
    expect((await renderDocument(preview.snapshot, logo)).length).toBeLessThan(1000000);
    await service.saveSettings(actor("direction"), config);
    expect(
      documentInputSchema.safeParse({
        ...input(),
        kind: "guardian_attendance_declaration",
        guardianName: "Fictício",
        attendanceDate: "2026-12-08",
        startTime: "09:00",
        endTime: "08:00",
      }).success,
    ).toBe(false);
    await expect(
      service.saveSettings(actor("direction"), {
        ...config,
        templates: {
          ...config.templates,
          enrollment_declaration: "Campo não permitido {{segredo}}",
        },
      }),
    ).rejects.toMatchObject({ code: "INVALID_INPUT" });
  });
  it("rejects inactive enrollment, missing sources and unsafe public origins", async () => {
    const inactiveId = randomUUID();
    await fixture.client`INSERT INTO students(id,full_name,active) SELECT ${inactiveId},full_name,false FROM students WHERE id=${studentId}`;
    await expect(
      service.preview(actor(), {
        id: randomUUID(),
        kind: "enrollment_declaration",
        studentId: inactiveId,
      }),
    ).rejects.toMatchObject({ code: "ACTIVE_ENROLLMENT_REQUIRED" });
    await expect(
      service.preview(actor(), {
        id: randomUUID(),
        kind: "occurrence_report",
        occurrenceId: randomUUID(),
        additionalText: "",
      }),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
    const unsafe = new DocumentService(fixture.db, "demo", "http://example.com");
    await expect(unsafe.preview(actor(), input())).rejects.toMatchObject({
      code: "DOCUMENT_ORIGIN_REQUIRED",
    });
  });
  it("rate limits public checks without revealing document content", async () => {
    let last = 0;
    for (let i = 0; i < 31; i++)
      last = (
        await app.inject({ url: `/api/verify/${"0".repeat(32)}`, remoteAddress: "192.0.2.50" })
      ).statusCode;
    expect(last).toBe(429);
  });
  it("rolls back issuance when its audit cannot be persisted", async () => {
    const value = input(),
      preview = await service.preview(actor(), value);
    await fixture.client`CREATE FUNCTION reject_document_audit() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN IF NEW.action='document.issue' THEN RAISE EXCEPTION 'fixture audit failure'; END IF; RETURN NEW; END $$`;
    await fixture.client`CREATE TRIGGER reject_document_audit BEFORE INSERT ON audit_log FOR EACH ROW EXECUTE FUNCTION reject_document_audit()`;
    try {
      await expect(service.issue(actor(), value, preview.reviewToken)).rejects.toThrow();
      expect(
        await fixture.client`SELECT id FROM issued_documents WHERE id=${value.id}`,
      ).toHaveLength(0);
    } finally {
      await fixture.client`DROP TRIGGER reject_document_audit ON audit_log`;
      await fixture.client`DROP FUNCTION reject_document_audit()`;
    }
  });
  it("paginates issued documents without repetition and audits reprints and revocation", async () => {
    const first = await service.list(actor(), 1),
      second = await service.list(actor(), 2);
    expect(first.items).toHaveLength(20);
    expect(first.total).toBeGreaterThan(20);
    expect(second.items.length).toBeGreaterThan(0);
    expect(first.items.every((row) => !second.items.some((other) => other.id === row.id))).toBe(
      true,
    );
    const { issued } = await issue();
    await service.pdf(actor(), issued.id);
    await service.revoke(actor(), issued.id);
    await service.revoke(actor(), issued.id);
    const audit =
      await fixture.client`SELECT action,meta FROM audit_log WHERE entity_id=${issued.id} ORDER BY id`;
    expect(audit.map((row) => row.action)).toEqual([
      "document.view",
      "document.issue",
      "document.view",
      "document.revoke",
    ]);
    expect(audit.every((row) => JSON.stringify(row.meta) === "{}")).toBe(true);
  });
  it("requires CSRF on every private document mutation and keeps public verification identical across roles", async () => {
    const { issued, preview } = await issue();
    for (const url of [
      "/api/documents/settings",
      "/api/documents/preview",
      "/api/documents/issue",
      `/api/documents/${issued.id}/revoke`,
    ]) {
      const response = await app.inject({
        method: "POST",
        url,
        headers: { cookie: actor("direction").headers.cookie ?? "" },
        payload: {},
      });
      expect(response.statusCode).toBe(403);
      expect(response.json().code).toBe("CSRF_REQUIRED");
    }
    const publicValue = (await app.inject(`/api/verify/${preview.snapshot.code}`)).json();
    for (const role of roleSchema.options) {
      expect(
        (
          await app.inject({
            url: `/api/verify/${preview.snapshot.code}`,
            headers: actor(role).headers,
          })
        ).json(),
      ).toEqual(publicValue);
    }
  });
  it("retains the original logo for reprinting and refuses missing or modified stored images", async () => {
    const original = await service.getSettings(actor("direction"));
    const png = await QRCode.toBuffer("logo original ficticio");
    const saved = await service.saveSettings(actor("direction"), {
      ...original,
      logoBase64: png.toString("base64"),
    });
    const value = await issue();
    const before = await service.pdf(actor(), value.issued.id);
    await service.saveSettings(actor("direction"), original);
    expect(await service.pdf(actor(), value.issued.id)).toEqual(before);
    expect(value.preview.snapshot.school.logo?.id).toBe(saved.logo?.id);
    expect(JSON.stringify(value.preview.snapshot)).not.toContain(png.toString("base64"));
    const key = saved.logo?.id ?? "",
      bytes = await logoStore.get(key);
    logoObjects.set(key, Buffer.from("altered"));
    await expect(service.pdf(actor(), value.issued.id)).rejects.toMatchObject({
      code: "DOCUMENT_STORAGE_UNAVAILABLE",
    });
    logoObjects.delete(key);
    await expect(service.pdf(actor(), value.issued.id)).rejects.toMatchObject({
      code: "DOCUMENT_STORAGE_UNAVAILABLE",
    });
    logoObjects.set(key, bytes);
  });
});
