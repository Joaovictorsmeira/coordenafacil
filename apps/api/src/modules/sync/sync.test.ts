import { randomUUID } from "node:crypto";
import {
  type Role,
  roleSchema,
  syncBootstrapSchema,
  syncResponseSchema,
} from "@coordenafacil/shared";
import sharp from "sharp";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createTestDatabase } from "../../../test/database.ts";
import { buildApp } from "../../app.ts";
import { AuthService, csrfToken } from "../../auth/service.ts";
import { demoPassword, seedDemo } from "../../db/seed.ts";
import type { FileStorage } from "../../storage/file-storage.ts";

const id = () => {
  const uuid = randomUUID();
  return `${uuid.slice(0, 14)}7${uuid.slice(15)}`;
};
describe("offline sync boundary and account isolation", () => {
  let fixture: Awaited<ReturnType<typeof createTestDatabase>>, app: ReturnType<typeof buildApp>;
  let studentId: string, typeId: string, jpeg: string;
  const actors = new Map<Role, { id: string; headers: Record<string, string> }>();
  const objects = new Map<string, Buffer>();
  let storageDown = false;
  const storage: FileStorage = {
    async put(key, data) {
      if (storageDown) throw new Error("Storage unavailable");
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
  const actor = (role: Role) => {
    const value = actors.get(role);
    if (!value) throw new Error("Missing actor");
    return value;
  };
  const occurrence = (role: Role = "teacher") => {
    const key = id();
    return {
      id: key,
      kind: "occurrence",
      userId: actor(role).id,
      data: {
        id: key,
        studentId,
        typeId,
        description: "Relato fictício offline.",
        occurredAt: "2026-12-11T12:00:00Z",
        client_created_at: "2026-12-11T12:00:00Z",
      },
    };
  };
  const certificate = (role: Role = "secretary") => {
    const key = id();
    return {
      id: key,
      kind: "certificate",
      userId: actor(role).id,
      data: {
        id: key,
        studentId,
        startDate: "2026-12-11",
        endDate: "2026-12-12",
        notes: "Entrega fictícia offline.",
      },
    };
  };
  const push = (items: unknown[], role: Role = "teacher") =>
    app.inject({
      method: "POST",
      url: "/api/sync/push",
      headers: actor(role).headers,
      payload: { items },
    });
  beforeAll(async () => {
    fixture = await createTestDatabase();
    await seedDemo(fixture.db, "development");
    const auth = new AuthService(fixture.db, "sync-test-only-auth-secret-2026!");
    app = buildApp("development", undefined, { auth, fileStorage: storage });
    for (const role of roleSchema.options) {
      const [row] =
        await fixture.client`SELECT id,email FROM users WHERE role=${role} ORDER BY email LIMIT 1`;
      if (!row) throw new Error("Missing fictitious actor");
      const session = await auth.login(row.email, demoPassword, "sync-test");
      actors.set(role, {
        id: row.id,
        headers: { cookie: `session=${session.token}`, "x-csrf-token": csrfToken(session.token) },
      });
    }
    const [student] = await fixture.client`SELECT id FROM students WHERE active LIMIT 1`;
    const [type] = await fixture.client`SELECT id FROM occurrence_types WHERE active LIMIT 1`;
    studentId = student?.id;
    typeId = type?.id;
    jpeg = (
      await sharp({ create: { width: 24, height: 12, channels: 3, background: "white" } })
        .jpeg()
        .toBuffer()
    ).toString("base64");
    await app.ready();
  }, 120000);
  afterAll(async () => {
    if (app) await app.close();
    if (fixture) await fixture.close();
  }, 30000);
  it("requires authentication and CSRF on sync endpoints", async () => {
    expect((await app.inject("/api/sync/bootstrap")).statusCode).toBe(401);
    expect(
      (await app.inject({ method: "POST", url: "/api/sync/push", payload: { items: [] } }))
        .statusCode,
    ).toBe(401);
    expect(
      (
        await app.inject({
          method: "POST",
          url: "/api/sync/push",
          headers: { cookie: actor("teacher").headers.cookie },
          payload: { items: [occurrence()] },
        })
      ).statusCode,
    ).toBe(403);
  });
  for (const role of roleSchema.options) {
    it(`prepares only minimum reference data and enforces item permissions for ${role}`, async () => {
      const response = await app.inject({
        url: "/api/sync/bootstrap",
        headers: actor(role).headers,
      });
      expect(response.statusCode).toBe(200);
      expect(response.headers["cache-control"]).toBe("no-store");
      const data = syncBootstrapSchema.parse(response.json());
      expect(data.userId).toBe(actor(role).id);
      expect(data.students.length).toBeGreaterThan(0);
      expect(Object.keys(data.students[0] ?? {}).sort()).toEqual([
        "classId",
        "className",
        "fullName",
        "id",
      ]);
      expect(!!data.occurrenceOptions).toBe(role !== "secretary");
      expect(!!data.certificateOptions).toBe(role !== "teacher");
      expect(JSON.stringify(data)).not.toContain("guardian");
      expect(JSON.stringify(data)).not.toContain("email");
      expect(JSON.stringify(data)).not.toContain("actors");
      const result = await push([occurrence(role), certificate(role)], role);
      expect(result.statusCode).toBe(200);
      const items = syncResponseSchema.parse(result.json()).items;
      expect(items.map((item) => item.status)).toEqual([
        role === "secretary" ? "needs_review" : "synced",
        role === "teacher" ? "needs_review" : "synced",
      ]);
      expect(
        items
          .filter((item) => item.status === "needs_review")
          .every((item) => item.code === "FORBIDDEN"),
      ).toBe(true);
    });
  }
  it("isolates malformed/foreign payloads while saving valid items in the same batch", async () => {
    const wrongOwner = occurrence("coordination"),
      bad = occurrence(),
      valid = occurrence(),
      mismatch = occurrence();
    const response = await push([
      wrongOwner,
      { ...bad, data: { ...bad.data, diagnosis: "forbidden" } },
      { ...mismatch, data: { ...mismatch.data, id: id() } },
      valid,
    ]);
    expect(
      syncResponseSchema.parse(response.json()).items.map((item) => [item.status, item.code]),
    ).toEqual([
      ["needs_review", "FORBIDDEN"],
      ["needs_review", "INVALID_INPUT"],
      ["needs_review", "INVALID_INPUT"],
      ["synced", undefined],
    ]);
    const rows =
      await fixture.client`SELECT id FROM occurrences WHERE id IN (${wrongOwner.id}, ${bad.id}, ${mismatch.id}, ${valid.id})`;
    expect(rows.map((row) => row.id)).toEqual([valid.id]);
    expect(JSON.stringify(response.json())).not.toContain(valid.data.description);
  });
  it("is idempotent under parallel delivery and never overwrites another author's record", async () => {
    const input = occurrence();
    const responses = await Promise.all([push([input]), push([input])]);
    for (const response of responses) expect(response.json().items[0].status).toBe("synced");
    const [count] =
      await fixture.client`SELECT count(*)::int AS n FROM occurrences WHERE id=${input.id}`;
    expect(count?.n).toBe(1);
    const [stored] =
      await fixture.client`SELECT origin,client_created_at FROM occurrences WHERE id=${input.id}`;
    expect(stored?.origin).toBe("offline_sync");
    expect(new Date(stored?.client_created_at).toISOString()).toBe(
      new Date(input.data.client_created_at).toISOString(),
    );
    const foreign = await push([{ ...input, userId: actor("coordination").id }], "coordination");
    expect(foreign.json().items[0]).toMatchObject({
      status: "needs_review",
      code: "OCCURRENCE_ID_CONFLICT",
    });
    const changed = await push([
      { ...input, data: { ...input.data, description: "Outro relato fictício." } },
    ]);
    expect(changed.json().items[0].status).toBe("needs_review");
    const [audit] =
      await fixture.client`SELECT count(*)::int AS n FROM audit_log WHERE action='occurrence.create' AND entity_id=${input.id}`;
    expect(audit?.n).toBe(1);
  });
  it("revalidates attachment settings and file content, preserves retries and handles partial storage failure", async () => {
    const base = certificate(),
      input = { ...base, data: { ...base.data, attachment: { contentBase64: jpeg } } };
    let response = await push([input], "secretary");
    expect(response.json().items[0]).toMatchObject({
      status: "needs_review",
      code: "FEATURE_DISABLED",
    });
    await app.inject({
      method: "POST",
      url: "/api/certificates/settings",
      headers: actor("direction").headers,
      payload: { attachmentEnabled: true },
    });
    storageDown = true;
    response = await push([input, certificate()], "secretary");
    expect(response.json().items.map((item: { status: string }) => item.status)).toEqual([
      "failed",
      "synced",
    ]);
    storageDown = false;
    response = await push([input], "secretary");
    expect(response.json().items[0].status).toBe("synced");
    expect((await push([input], "secretary")).json().items[0].status).toBe("synced");
    expect(objects.size).toBe(1);
    const other = certificate();
    const invalid = await push(
      [
        {
          ...other,
          data: {
            ...other.data,
            attachment: { contentBase64: Buffer.from("MZ not a photo").toString("base64") },
          },
        },
      ],
      "secretary",
    );
    expect(invalid.json().items[0]).toMatchObject({ status: "needs_review", code: "INVALID_FILE" });
  });
  it("rejects batches over the item limit before processing them", async () => {
    const response = await push(Array.from({ length: 11 }, () => occurrence()));
    expect(response.statusCode).toBe(400);
  });
});
