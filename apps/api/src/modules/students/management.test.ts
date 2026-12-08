import { randomUUID } from "node:crypto";
import {
  importPreviewSchema,
  permissionMatrix,
  type Role,
  roleSchema,
  studentCreateSchema,
  studentRecordSchema,
} from "@coordenafacil/shared";
import { fakerPT_BR as faker } from "@faker-js/faker";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { z } from "zod";
import { createTestDatabase } from "../../../test/database.ts";
import { buildApp } from "../../app.ts";
import { AuthService, csrfToken } from "../../auth/service.ts";
import { demoPassword, seedDemo } from "../../db/seed.ts";
import type { PolicyUser } from "../../policies/index.ts";
import { StudentManagement } from "./management.ts";
import { studentManagementRoutes } from "./management-routes.ts";

describe("student management authorization and import integrity", () => {
  let fixture: Awaited<ReturnType<typeof createTestDatabase>>,
    app: ReturnType<typeof buildApp>,
    service: StudentManagement;
  const actors = new Map<Role, PolicyUser & { headers: Record<string, string> }>();
  let classId: string;
  const startDate = "2026-12-08";
  function actor(role: Role = "secretary") {
    const value = actors.get(role);
    if (!value) throw new Error("Missing fixture actor");
    return value;
  }
  beforeAll(async () => {
    fixture = await createTestDatabase();
    await seedDemo(fixture.db, "development");
    const auth = new AuthService(fixture.db, "student-test-auth-secret-2026!");
    app = buildApp("development", undefined, { auth });
    service = new StudentManagement(fixture.db);
    for (const role of roleSchema.options) {
      const [user] =
        await fixture.client`SELECT id,email FROM users WHERE role=${role} ORDER BY email LIMIT 1`;
      if (!user) throw new Error("Missing fictitious user");
      const session = await auth.login(user.email, demoPassword, "student-test");
      actors.set(role, {
        id: user.id,
        role,
        headers: { cookie: `session=${session.token}`, "x-csrf-token": csrfToken(session.token) },
      });
    }
    classId = (
      await service.saveClass(actor(), {
        name: `Turma ${faker.string.alphanumeric(8)}`,
        year: 2026,
        shift: "morning",
      })
    ).id;
    await app.ready();
  }, 120000);
  afterAll(async () => {
    if (app) await app.close();
    if (fixture) await fixture.close();
  }, 30000);
  const content = () =>
    studentCreateSchema.parse({
      fullName: faker.person.fullName(),
      registrationNumber: faker.string.uuid(),
      classId,
      startDate,
    });
  const csv = (registration = faker.string.uuid(), className = "Turma Importada Fictícia") => ({
    contentBase64: Buffer.from(
      `nome;matricula;turma;responsavel;telefone\n${faker.person.fullName()};${registration};${className};${faker.person.fullName()};0000`,
    ).toString("base64"),
    year: 2026,
    shift: "morning" as const,
    startDate,
  });
  for (const route of studentManagementRoutes) {
    it(`${route.method} ${route.url} enforces all roles and missing sessions`, async () => {
      const missing = await app.inject({
        method: route.method,
        url: route.url.replace(":id", randomUUID()),
        headers: { "x-csrf-token": "login" },
        ...(route.method === "POST" ? { payload: {} } : {}),
      });
      expect(missing.statusCode).toBe(401);
      for (const role of roleSchema.options) {
        const user = actor(role),
          target = await service.create(actor(), content());
        const classInput = {
          name: `Turma ${faker.string.alphanumeric(12)}`,
          year: 2026,
          shift: "morning",
        };
        const classTarget = await service.saveClass(actor(), { ...classInput, shift: "afternoon" });
        const input = csv();
        let payload: Record<string, unknown> = {};
        if (route.url.startsWith("/api/school-classes")) payload = classInput;
        if (route.url === "/api/students") payload = content();
        if (route.url.endsWith("/edit") && route.url.startsWith("/api/students")) {
          const { classId: _class, startDate: _date, id: _id, ...fields } = content();
          payload = fields;
        }
        if (route.url.endsWith("/active")) payload = { active: false };
        if (route.url.endsWith("/transfer")) payload = { classId: classTarget.id, startDate };
        if (route.url.endsWith("/preview")) payload = input;
        if (route.url.endsWith("/confirm")) {
          const response = await app.inject({
            method: "POST",
            url: "/api/students/import/preview",
            headers: user.headers,
            payload: input,
          });
          payload = {
            ...input,
            reviewToken:
              role === "teacher"
                ? "unavailable"
                : importPreviewSchema.parse(response.json()).reviewToken,
          };
        }
        const response = await app.inject({
          method: route.method,
          url: route.url.replace(
            ":id",
            route.url.startsWith("/api/school-classes") ? classTarget.id : target.id,
          ),
          headers: user.headers,
          ...(route.method === "POST" ? { payload } : {}),
        });
        const allowed = (permissionMatrix[route.action] as readonly Role[]).includes(role);
        const expected = !allowed
          ? 403
          : route.url.endsWith("/delete") || route.url.endsWith("/transfer")
            ? 204
            : route.method === "POST" &&
                ["/api/students", "/api/school-classes"].includes(route.url)
              ? 201
              : 200;
        expect(response.statusCode, `${role}: ${response.body}`).toBe(expected);
      }
    }, 30000);
  }
  it("never exposes guardian fields to teachers, including detail endpoints", async () => {
    const student = await service.create(actor(), {
      ...content(),
      guardianName: faker.person.fullName(),
      guardianPhone: "0000",
    });
    const detail = await app.inject({
      url: `/api/students/${student.id}/details`,
      headers: actor("teacher").headers,
    });
    expect(detail.statusCode).toBe(403);
    expect(detail.body).not.toMatch(/guardian|0000/);
    const search = await app.inject({
      method: "POST",
      url: "/api/students/search",
      headers: actor("teacher").headers,
      payload: { q: student.fullName },
    });
    expect(search.statusCode).toBe(200);
    expect(search.body).not.toMatch(/guardian|registrationNumber|birthDate/);
  });
  it("previews without changing students, classes or enrollments; reimporting does not duplicate", async () => {
    const count = async () =>
      fixture.client`SELECT (SELECT count(*) FROM students)::int AS students, (SELECT count(*) FROM enrollments)::int AS enrollments, (SELECT count(*) FROM school_classes)::int AS classes`;
    const before = await count(),
      input = csv(),
      preview = await service.preview(actor(), input);
    expect(await count()).toEqual(before);
    expect(preview.issues).toEqual([]);
    expect(preview.rows[0]?.action).toBe("create");
    await service.confirm(actor(), input, preview.reviewToken ?? "");
    const after = await count(),
      repeat = await service.preview(actor(), input);
    expect(repeat.rows[0]?.action).toBe("update");
    await service.confirm(actor(), input, repeat.reviewToken ?? "");
    expect(await count()).toEqual(after);
    await expect(service.confirm(actor(), input, preview.reviewToken ?? "")).rejects.toMatchObject({
      code: "IMPORT_REVIEW_REQUIRED",
    });
  });
  it("preserves history on CSV class changes and on concurrent transfers", async () => {
    const registration = faker.string.uuid(),
      input = csv(registration);
    const preview = await service.preview(actor(), input);
    await service.confirm(actor(), input, preview.reviewToken ?? "");
    const changed = {
      ...input,
      contentBase64: Buffer.from(
        Buffer.from(input.contentBase64, "base64")
          .toString("utf8")
          .replace("Turma Importada Fictícia", "Outra Turma Fictícia"),
      ).toString("base64"),
    };
    const transfer = await service.preview(actor(), changed);
    expect(transfer.rows[0]?.action).toBe("transfer");
    await service.confirm(actor(), changed, transfer.reviewToken ?? "");
    const [student] =
      await fixture.client`SELECT id FROM students WHERE registration_number=${registration}`;
    if (!student) throw new Error("Missing imported fixture");
    await Promise.all([
      service.transfer(actor(), student.id, { classId, startDate }),
      service.transfer(actor(), student.id, { classId, startDate }),
    ]);
    const detail = await service.detail(actor(), student.id);
    expect(detail.enrollments).toHaveLength(3);
    expect(detail.enrollments.filter((e) => e.endDate === null)).toHaveLength(1);
  });
  it("requires an unmodified, current, actor-bound review before importing", async () => {
    const input = csv(),
      preview = await service.preview(actor(), input);
    await expect(
      service.confirm(actor("direction"), input, preview.reviewToken ?? ""),
    ).rejects.toMatchObject({ code: "IMPORT_REVIEW_REQUIRED" });
    await expect(
      service.confirm(actor(), { ...input, year: 2027 }, preview.reviewToken ?? ""),
    ).rejects.toMatchObject({ code: "IMPORT_REVIEW_REQUIRED" });
    const invalid = {
      ...input,
      contentBase64: Buffer.from("nome;matricula;turma\nPessoa Fictícia;;7 A").toString("base64"),
    };
    expect((await service.preview(actor(), invalid)).reviewToken).toBeNull();
    await expect(service.confirm(actor(), invalid, "bad")).rejects.toMatchObject({
      code: "IMPORT_REVIEW_REQUIRED",
    });
    await expect(
      service.confirm(actor(), input, `${Date.now() + 60000}.${"á".repeat(64)}`),
    ).rejects.toMatchObject({ code: "IMPORT_REVIEW_REQUIRED" });
  });
  it("retries the same student id without duplicating enrollment or create audits", async () => {
    const input = { ...content(), id: randomUUID() };
    const first = await service.create(actor(), input),
      second = await service.create(actor(), input);
    expect(second.id).toBe(first.id);
    expect(
      await fixture.client`SELECT id FROM enrollments WHERE student_id=${first.id}`,
    ).toHaveLength(1);
    expect(
      await fixture.client`SELECT id FROM audit_log WHERE entity_id=${first.id} AND action='student.create'`,
    ).toHaveLength(1);
  });
  it("prevents deleting historical classes and duplicate registrations; inactive students leave lookup", async () => {
    const input = content(),
      first = await service.create(actor(), input);
    await expect(service.create(actor(), input)).rejects.toMatchObject({
      code: "STUDENT_REGISTRATION_CONFLICT",
    });
    await expect(service.deleteClass(actor(), classId)).rejects.toMatchObject({
      code: "CLASS_IN_USE",
    });
    await expect(
      service.transfer(actor(), first.id, { classId: randomUUID(), startDate }),
    ).rejects.toMatchObject({ code: "CLASS_NOT_FOUND" });
    await service.active(actor(), first.id, false);
    const lookup = await app.inject({
      url: "/api/students/lookup",
      headers: actor("teacher").headers,
    });
    expect(lookup.json().students.some((s: { id: string }) => s.id === first.id)).toBe(false);
    await expect(service.transfer(actor(), first.id, { classId, startDate })).rejects.toMatchObject(
      { code: "STUDENT_INACTIVE" },
    );
  });
  it("audits mutations and transfers without storing names, contacts or CSV contents", async () => {
    const student = await service.create(actor(), content());
    await service.active(actor(), student.id, false);
    const logs =
      await fixture.client`SELECT action,meta FROM audit_log WHERE entity_id=${student.id}`;
    expect(logs.map((r) => r.action)).toEqual(
      expect.arrayContaining(["student.create", "student.transfer", "student.active"]),
    );
    expect(logs.every((r) => JSON.stringify(r.meta) === "{}")).toBe(true);
  });
  it("filters the whole student registry before returning bounded pages without repeats", async () => {
    const marker = faker.string.alphanumeric(12);
    for (let i = 0; i < 13; i++)
      await service.create(actor(), {
        ...content(),
        fullName: `${faker.person.fullName()} Árvore ${marker}`,
      });
    const request = async (page: number) =>
      app.inject({
        method: "POST",
        url: "/api/students/list",
        headers: actor().headers,
        payload: { q: `arvore ${marker}`, page },
      });
    const first = await request(1),
      second = await request(2);
    expect(first.statusCode).toBe(200);
    expect(second.statusCode).toBe(200);
    expect(first.json()).toMatchObject({ page: 1, pageSize: 10, total: 13, totalPages: 2 });
    expect(first.json().items).toHaveLength(10);
    expect(second.json().items).toHaveLength(3);
    const ids = [...first.json().items, ...second.json().items].map((s: { id: string }) => s.id);
    expect(new Set(ids).size).toBe(13);
    expect(first.body).not.toMatch(/guardianName|guardianPhone|birthDate/);
    expect(first.json().items.every((s: { classId: string }) => s.classId === classId)).toBe(true);
    const denied = await app.inject({
      method: "POST",
      url: "/api/students/list",
      headers: actor("teacher").headers,
      payload: { q: marker },
    });
    expect(denied.statusCode).toBe(403);
    expect(denied.body).not.toContain(marker);
  });
  it("combines name, current class, status and unassigned filters and clamps empty pages", async () => {
    const marker = faker.string.alphanumeric(12);
    const active = await service.create(actor(), {
      ...content(),
      fullName: `${faker.person.fullName()} ${marker}`,
    });
    const inactive = await service.create(actor(), {
      ...content(),
      fullName: `${faker.person.fullName()} ${marker}`,
    });
    const unassigned = await service.create(actor(), {
      ...content(),
      fullName: `${faker.person.fullName()} ${marker}`,
      classId: null,
    });
    await service.active(actor(), inactive.id, false);
    const nextClass = await service.saveClass(actor(), {
      name: faker.string.alphanumeric(12),
      year: 2026,
      shift: "afternoon",
    });
    await service.transfer(actor(), active.id, { classId: nextClass.id, startDate });
    const list = async (filters: Record<string, unknown>) => {
      const response = await app.inject({
        method: "POST",
        url: "/api/students/list",
        headers: actor().headers,
        payload: { q: marker, ...filters },
      });
      expect(response.statusCode).toBe(200);
      return response.json();
    };
    expect((await list({ classId, status: "all" })).items.map((s: { id: string }) => s.id)).toEqual(
      [inactive.id],
    );
    expect((await list({ classId, status: "active" })).items).toHaveLength(0);
    const current = await list({ classId: nextClass.id, status: "active", page: 999 });
    expect(current).toMatchObject({ page: 1, totalPages: 1, total: 1 });
    expect(current.items[0]).toMatchObject({
      id: active.id,
      classId: nextClass.id,
      className: nextClass.name,
    });
    expect((await list({ classId: "none" })).items.map((s: { id: string }) => s.id)).toEqual([
      unassigned.id,
    ]);
  });
  it("treats name wildcards literally and audits filtered student reads", async () => {
    const marker = faker.string.alphanumeric(12);
    await service.create(actor(), {
      ...content(),
      fullName: `${faker.person.fullName()} % ${marker}`,
    });
    await service.create(actor(), {
      ...content(),
      fullName: `${faker.person.fullName()} X ${marker}`,
    });
    const response = await app.inject({
      method: "POST",
      url: "/api/students/list",
      headers: actor().headers,
      payload: { q: `% ${marker}` },
    });
    expect(response.statusCode).toBe(200);
    expect(response.json().total).toBe(1);
    expect(response.json().items).toHaveLength(1);
    const logs =
      await fixture.client`SELECT meta FROM audit_log WHERE actor_id=${actor().id} AND action='student.view'`;
    expect(logs.length).toBeGreaterThan(0);
    expect(JSON.stringify(logs)).not.toContain(marker);
  });
  it("keeps the original GET contract for interfaces cached before the list revision", async () => {
    const response = await app.inject({ url: "/api/students", headers: actor().headers });
    expect(response.statusCode).toBe(200);
    const originalContract = z.strictObject({ items: z.array(studentRecordSchema) });
    expect(originalContract.safeParse(response.json()).success).toBe(true);
    expect(response.json().items).toHaveLength(100);
    expect(
      (await app.inject({ url: "/api/students", headers: actor("teacher").headers })).statusCode,
    ).toBe(403);
  });
});
