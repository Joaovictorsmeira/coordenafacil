import { randomUUID } from "node:crypto";
import {
  type CertificateCreate,
  certificateCreateSchema,
  certificateFileLimit,
  certificateListSchema,
  certificateRecordSchema,
  permissionMatrix,
  type Role,
  roleSchema,
} from "@coordenafacil/shared";
import { PDFDocument, PDFName } from "pdf-lib";
import sharp from "sharp";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createTestDatabase } from "../../../test/database.ts";
import { buildApp } from "../../app.ts";
import { AuthService, csrfToken } from "../../auth/service.ts";
import { demoPassword, seedDemo } from "../../db/seed.ts";
import type { PolicyUser } from "../../policies/index.ts";
import type { FileStorage } from "../../storage/file-storage.ts";
import { normalizeAttachment } from "./attachment.ts";
import { certificateRoutes } from "./routes.ts";
import { CertificateService } from "./service.ts";

describe("certificate privacy, attachments and transactional registration", () => {
  let fixture: Awaited<ReturnType<typeof createTestDatabase>>,
    service: CertificateService,
    app: ReturnType<typeof buildApp>,
    studentId: string,
    classId: string,
    jpeg: Buffer;
  const objects = new Map<string, Buffer>(),
    actors = new Map<Role, PolicyUser & { headers: Record<string, string> }>();
  const storage: FileStorage = {
    async put(key, data) {
      if (objects.has(key)) throw new Error("Already stored");
      objects.set(key, Buffer.from(data));
    },
    async get(key) {
      const data = objects.get(key);
      if (!data) throw new Error("Missing fixture");
      return data;
    },
    async remove(key) {
      objects.delete(key);
    },
  };
  const actor = (role: Role = "secretary") => {
    const value = actors.get(role);
    if (!value) throw new Error("Missing actor");
    return value;
  };
  const input = (): CertificateCreate => ({
    id: randomUUID(),
    studentId,
    startDate: "2026-12-08",
    endDate: "2026-12-09",
    notes: "Entregue à secretaria, exemplo fictício.",
  });
  const attached = () => ({ ...input(), attachment: { contentBase64: jpeg.toString("base64") } });
  beforeAll(async () => {
    fixture = await createTestDatabase();
    await seedDemo(fixture.db, "development");
    const auth = new AuthService(fixture.db, "certificate-test-auth-secret-2026!");
    service = new CertificateService(fixture.db, storage);
    app = buildApp("development", undefined, { auth, fileStorage: storage });
    for (const role of roleSchema.options) {
      const [row] =
        await fixture.client`SELECT id,email FROM users WHERE role=${role} ORDER BY email LIMIT 1`;
      if (!row) throw new Error("Missing fake actor");
      const session = await auth.login(row.email, demoPassword, "certificate-test");
      actors.set(role, {
        id: row.id,
        role,
        headers: { cookie: `session=${session.token}`, "x-csrf-token": csrfToken(session.token) },
      });
    }
    const [enrollment] =
      await fixture.client`SELECT student_id,class_id FROM enrollments WHERE end_date IS NULL LIMIT 1`;
    studentId = enrollment?.student_id;
    classId = enrollment?.class_id;
    jpeg = await sharp({ create: { width: 24, height: 12, channels: 3, background: "white" } })
      .jpeg()
      .toBuffer();
    await app.ready();
  }, 120000);
  afterAll(async () => {
    if (app) await app.close();
    if (fixture) await fixture.close();
  }, 30000);
  for (const route of certificateRoutes)
    it(`${route.method} ${route.url} enforces missing sessions and every role`, async () => {
      expect(
        (
          await app.inject({
            method: route.method,
            url: route.url.replace(":id", randomUUID()),
            ...(route.method === "POST" ? { payload: {} } : {}),
          })
        ).statusCode,
      ).toBe(401);
      for (const role of roleSchema.options) {
        let value = input();
        if (route.url.endsWith("/file")) {
          await service.configure(actor("direction"), true);
          value = attached();
        }
        const target = await service.create(actor(), value);
        await service.configure(actor("direction"), false);
        const payload =
          route.url === "/api/certificates"
            ? input()
            : route.url.endsWith("/settings")
              ? { attachmentEnabled: false }
              : {};
        const response = await app.inject({
          method: route.method,
          url: route.url.replace(":id", target.id),
          headers: actor(role).headers,
          ...(route.method === "POST" ? { payload } : {}),
        });
        const allowed = (permissionMatrix[route.action] as readonly string[]).includes(role);
        expect(response.statusCode).toBe(
          allowed
            ? route.url.endsWith("/delete")
              ? 204
              : route.url === "/api/certificates"
                ? 201
                : 200
            : 403,
        );
        if (allowed && route.url.endsWith("/file")) {
          expect(response.headers["x-content-type-options"]).toBe("nosniff");
          expect(response.headers["content-disposition"]).toMatch(
            /^attachment; filename="anexo-[a-f0-9-]+\.jpg"$/,
          );
          expect(response.headers["cache-control"]).toBe("no-store");
        }
      }
    });
  it("starts with attachments off, rejects upload and never creates file metadata", async () => {
    expect((await service.options(actor())).attachmentEnabled).toBe(false);
    const before = objects.size;
    const response = await app.inject({
      method: "POST",
      url: "/api/certificates",
      headers: actor().headers,
      payload: attached(),
    });
    expect(response.statusCode).toBe(409);
    expect(response.json().code).toBe("FEATURE_DISABLED");
    expect(objects.size).toBe(before);
  });
  it("rejects invalid dates, excess notes, unknown diagnosis and CID fields", async () => {
    for (const bad of [
      { ...input(), endDate: "2026-12-07" },
      { ...input(), startDate: "2026-02-30" },
      { ...input(), notes: "a".repeat(201) },
      { ...input(), cid: "fictitious" },
      { ...input(), diagnosis: "fictitious" },
      { ...input(), fileId: randomUUID() },
    ]) {
      expect(certificateCreateSchema.safeParse(bad).success).toBe(false);
      expect(
        (
          await app.inject({
            method: "POST",
            url: "/api/certificates",
            headers: actor().headers,
            payload: bad,
          })
        ).statusCode,
      ).toBe(400);
    }
    const columns =
      await fixture.client`SELECT column_name FROM information_schema.columns WHERE table_name='medical_certificates'`;
    expect(columns.map((row) => row.column_name)).not.toContain("cid");
    expect(columns.map((row) => row.column_name)).not.toContain("diagnosis");
    await expect(
      fixture.client`INSERT INTO medical_certificates(id,student_id,start_date,end_date,registered_by,request_digest) VALUES(${randomUUID()},${studentId},'2026-12-09','2026-12-08',${actor().id},'fixture')`,
    ).rejects.toMatchObject({ code: "23514" });
  });
  it("registers once after simultaneous retries and refuses conflicting identity/content", async () => {
    const value = input();
    const [first, retry] = await Promise.all([
      service.create(actor(), value),
      service.create(actor(), value),
    ]);
    expect(first.id).toBe(retry.id);
    expect(certificateRecordSchema.safeParse(first).success).toBe(true);
    await expect(service.create(actor(), { ...value, notes: "changed" })).rejects.toMatchObject({
      code: "CERTIFICATE_CONFLICT",
    });
    await expect(service.create(actor("coordination"), value)).rejects.toMatchObject({
      code: "CERTIFICATE_CONFLICT",
    });
    const audit =
      await fixture.client`SELECT action FROM audit_log WHERE entity_id=${value.id} AND action='certificate.create'`;
    expect(audit).toHaveLength(1);
  });
  it("filters overlapping periods, student and class before paginating without repeats", async () => {
    for (let i = 0; i < 12; i++)
      await service.create(actor(), { ...input(), startDate: "2027-02-01", endDate: "2027-02-03" });
    const filter = { page: 1, studentId, classId, from: "2027-02-02", to: "2027-02-02" };
    const first = certificateListSchema.parse(await service.list(actor(), filter)),
      second = await service.list(actor(), { ...filter, page: 2 });
    expect(first.total).toBe(12);
    expect(first.pages).toBe(2);
    expect(first.items).toHaveLength(10);
    expect(second.items).toHaveLength(2);
    expect(second.items.every((row) => first.items.every((other) => row.id !== other.id))).toBe(
      true,
    );
    expect((await service.list(actor(), { ...filter, classId: randomUUID() })).total).toBe(0);
    expect(JSON.stringify(first)).not.toContain("notes");
  });
  it("rejects renamed executables, oversized/corrupted files and encrypted or empty PDFs", async () => {
    await service.configure(actor("direction"), true);
    for (const content of [
      Buffer.from("MZ renamed.exe.jpg"),
      Buffer.from("%PDF-invalid"),
      jpeg.subarray(0, 16),
    ]) {
      const response = await app.inject({
        method: "POST",
        url: "/api/certificates",
        headers: actor().headers,
        payload: { ...input(), attachment: { contentBase64: content.toString("base64") } },
      });
      expect(response.statusCode).toBe(400);
      expect(response.json().code).toBe("INVALID_FILE");
    }
    await expect(normalizeAttachment(Buffer.alloc(certificateFileLimit + 1))).rejects.toMatchObject(
      { code: "FILE_TOO_LARGE" },
    );
    const pdf = await PDFDocument.create();
    await expect(
      normalizeAttachment(Buffer.from(await pdf.save({ addDefaultPage: false }))),
    ).rejects.toMatchObject({ code: "INVALID_FILE" });
    pdf.addPage();
    pdf.context.trailerInfo.Encrypt = pdf.context.register(
      pdf.context.obj({ Filter: PDFName.of("Standard") }),
    );
    await expect(normalizeAttachment(Buffer.from(await pdf.save()))).rejects.toMatchObject({
      code: "INVALID_FILE",
    });
    await service.configure(actor("direction"), false);
  });
  it("normalizes JPEG, PNG and WebP to bounded images and removes generated GPS EXIF", async () => {
    const photo = await sharp({
      create: { width: 2400, height: 1800, channels: 3, background: "white" },
    })
      .withExif({
        IFD0: { Artist: "Fictitious fixture" },
        IFD3: {
          GPSLatitudeRef: "N",
          GPSLatitude: "12/1 34/1 56/1",
          GPSLongitudeRef: "E",
          GPSLongitude: "1/1 2/1 3/1",
        },
      })
      .jpeg()
      .toBuffer();
    const original = await sharp(photo).metadata();
    expect(original.exif).toBeDefined();
    expect(original.exif?.length).toBeGreaterThan(50);
    expect(
      original.exif?.includes(Buffer.from([0x25, 0x88])) ||
        original.exif?.includes(Buffer.from([0x88, 0x25])),
    ).toBe(true);
    const image = await normalizeAttachment(photo),
      meta = await sharp(image.data).metadata();
    expect(meta.width).toBeLessThanOrEqual(1600);
    expect(meta.height).toBeLessThanOrEqual(1600);
    expect(meta.exif).toBeUndefined();
    expect(meta.xmp).toBeUndefined();
    for (const format of ["png", "webp"] as const) {
      const raw = await sharp(jpeg).toFormat(format).toBuffer(),
        normalized = await normalizeAttachment(raw);
      expect(normalized.mime).toBe("image/jpeg");
      expect((await sharp(normalized.data).metadata()).format).toBe("jpeg");
    }
  });
  it("validates printable PDFs and drops automatic document scripts", async () => {
    const pdf = await PDFDocument.create();
    pdf.addPage();
    pdf.setAuthor("Fictitious metadata");
    pdf.addJavaScript("fixture", "app.alert('fixture')");
    const file = await normalizeAttachment(Buffer.from(await pdf.save()));
    expect(file.mime).toBe("application/pdf");
    const parsed = await PDFDocument.load(file.data);
    expect(parsed.getPageCount()).toBe(1);
    expect(parsed.catalog.has(PDFName.of("Names"))).toBe(false);
  });
  it("uses opaque keys, audits downloads and blocks deleted or tampered files", async () => {
    await service.configure(actor("direction"), true);
    const record = await service.create(actor(), attached());
    const [file] =
      await fixture.client`SELECT f.storage_key,f.sha256 FROM files f JOIN medical_certificates c ON c.file_id=f.id WHERE c.id=${record.id}`;
    expect(file?.storage_key).toMatch(/^[0-9a-f-]{36}$/);
    expect(file?.storage_key).not.toBe(record.id);
    const downloaded = await service.download(actor("coordination"), record.id);
    expect(downloaded.mime).toBe("image/jpeg");
    expect(
      await fixture.client`SELECT id FROM audit_log WHERE action='certificate.download' AND entity_id=${record.id}`,
    ).toHaveLength(1);
    const original = objects.get(file?.storage_key);
    objects.set(file?.storage_key, Buffer.from("tampered"));
    await expect(service.download(actor(), record.id)).rejects.toMatchObject({
      code: "FILE_STORAGE_UNAVAILABLE",
    });
    if (!original) throw new Error("Missing fixture bytes");
    objects.set(file?.storage_key, original);
    await service.configure(actor("direction"), false);
    expect((await service.download(actor(), record.id)).bytes.length).toBeGreaterThan(0);
    await service.remove(actor(), record.id);
    await service.remove(actor(), record.id);
    await expect(service.detail(actor(), record.id)).rejects.toMatchObject({ code: "NOT_FOUND" });
    await expect(service.download(actor(), record.id)).rejects.toMatchObject({ code: "NOT_FOUND" });
    expect(
      await fixture.client`SELECT id FROM audit_log WHERE action='certificate.delete' AND entity_id=${record.id}`,
    ).toHaveLength(1);
  });
  it("rolls back both database records and newly stored bytes on audit failure", async () => {
    await service.configure(actor("direction"), true);
    const value = attached(),
      count = objects.size;
    await fixture.client`CREATE FUNCTION reject_certificate_audit() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN IF NEW.action='certificate.create' THEN RAISE EXCEPTION 'fixture failure'; END IF; RETURN NEW; END $$`;
    await fixture.client`CREATE TRIGGER reject_certificate_audit BEFORE INSERT ON audit_log FOR EACH ROW EXECUTE FUNCTION reject_certificate_audit()`;
    try {
      await expect(service.create(actor(), value)).rejects.toThrow();
      expect(
        await fixture.client`SELECT id FROM medical_certificates WHERE id=${value.id}`,
      ).toHaveLength(0);
      expect(objects.size).toBe(count);
    } finally {
      await fixture.client`DROP TRIGGER reject_certificate_audit ON audit_log`;
      await fixture.client`DROP FUNCTION reject_certificate_audit()`;
      await service.configure(actor("direction"), false);
    }
  });
  it("requires CSRF and never exposes storage objects as static files", async () => {
    expect(
      (
        await app.inject({
          method: "POST",
          url: "/api/certificates",
          headers: { cookie: actor().headers.cookie ?? "" },
          payload: input(),
        })
      ).json().code,
    ).toBe("CSRF_REQUIRED");
    expect((await app.inject(`/uploads/certificates/${randomUUID()}`)).statusCode).toBe(404);
  });
  it("preserves a committed attachment if the database commit acknowledgement is lost", async () => {
    await service.configure(actor("direction"), true);
    const value = attached();
    const uncertainDb = new Proxy(fixture.db, {
      get(target, property, receiver) {
        if (property === "transaction")
          return async (...args: Parameters<typeof target.transaction>) => {
            await target.transaction(...args);
            throw new Error("fixture lost commit acknowledgement");
          };
        return Reflect.get(target, property, receiver);
      },
    });
    const uncertain = new CertificateService(uncertainDb, storage);
    await expect(uncertain.create(actor(), value)).rejects.toThrow(
      "fixture lost commit acknowledgement",
    );
    const retry = await service.create(actor(), value);
    expect(retry.id).toBe(value.id);
    expect((await service.download(actor(), value.id)).bytes.length).toBeGreaterThan(0);
    expect(
      await fixture.client`SELECT id FROM medical_certificates WHERE id=${value.id}`,
    ).toHaveLength(1);
    await service.configure(actor("direction"), false);
  });
});
