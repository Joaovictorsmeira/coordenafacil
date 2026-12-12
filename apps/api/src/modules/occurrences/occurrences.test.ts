import { randomUUID } from "node:crypto";
import {
  occurrenceFiltersSchema,
  permissionMatrix,
  type Role,
  roleSchema,
  studentLookupSchema,
  studentSearchResultsSchema,
} from "@coordenafacil/shared";
import { fakerPT_BR as faker } from "@faker-js/faker";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createTestDatabase } from "../../../test/database.ts";
import { buildApp } from "../../app.ts";
import { AuthService, csrfToken } from "../../auth/service.ts";
import { occurrences } from "../../db/schema.ts";
import { demoPassword, seedDemo } from "../../db/seed.ts";
import { studentRoutes } from "../students/routes.ts";
import { occurrenceRoutes } from "./routes.ts";
import { OccurrenceService } from "./service.ts";

describe("occurrences API and integrity", () => {
  let fixture: Awaited<ReturnType<typeof createTestDatabase>>,
    app: ReturnType<typeof buildApp>,
    service: OccurrenceService;
  const now = new Date("2026-12-07T12:00:00Z");
  const accounts = new Map<Role, { id: string; role: Role; headers: Record<string, string> }>();
  let otherTeacher: { id: string; role: "teacher" };
  let studentId: string, typeId: string;
  beforeAll(async () => {
    fixture = await createTestDatabase();
    await seedDemo(fixture.db, "development");
    service = new OccurrenceService(fixture.db, () => now);
    const auth = new AuthService(fixture.db, "occurrence-test-auth-secret-2026!", () => now);
    app = buildApp("development", undefined, { auth });
    for (const role of roleSchema.options) {
      const [row] =
        await fixture.client`SELECT id,email FROM users WHERE role=${role} ORDER BY email LIMIT 1`;
      if (!row) throw new Error("Missing fictitious account");
      const session = await auth.login(row.email, demoPassword, "occurrence-fixture");
      accounts.set(role, {
        id: row.id,
        role,
        headers: { cookie: `session=${session.token}`, "x-csrf-token": csrfToken(session.token) },
      });
    }
    const [other] = await fixture.client`SELECT id FROM users WHERE email='teacher2@demo.example'`;
    const [student] = await fixture.client`SELECT id FROM students LIMIT 1`;
    const [type] = await fixture.client`SELECT id FROM occurrence_types LIMIT 1`;
    if (!other || !student || !type) throw new Error("Missing fixtures");
    otherTeacher = { id: other.id, role: "teacher" };
    studentId = student.id;
    typeId = type.id;
    await app.ready();
  }, 120000);
  afterAll(async () => {
    if (app) await app.close();
    if (fixture) await fixture.close();
  }, 30000);
  function actor(role: Role) {
    const value = accounts.get(role);
    if (!value) throw new Error("Missing actor");
    return value;
  }
  function content() {
    return {
      studentId,
      typeId,
      occurredAt: now.toISOString(),
      description: "Relato exclusivamente fictício.",
    };
  }
  async function create(role: Role = "teacher") {
    const item = await service.create(actor(role), {
      ...content(),
      id: randomUUID(),
      client_created_at: now.toISOString(),
    });
    if (!item) throw new Error("Missing created occurrence");
    return item;
  }
  for (const route of [...occurrenceRoutes, ...studentRoutes]) {
    it(`${route.method} ${route.url} enforces the complete role matrix`, async () => {
      const missing = await app.inject({
        method: route.method,
        url: route.url.replace(":id", randomUUID()),
        headers: { "x-csrf-token": "login" },
        ...(route.method === "POST" ? { payload: {} } : {}),
      });
      expect(missing.statusCode).toBe(401);
      for (const role of roleSchema.options) {
        const user = actor(role);
        const record = await create(role === "secretary" ? "teacher" : role);
        if (route.url.endsWith("/withdraw") || route.url.endsWith("/duplicate-review"))
          await fixture.db
            .update(occurrences)
            .set({ reviewFlag: "possible_duplicate" })
            .where(eq(occurrences.id, record.id));
        let payload: Record<string, unknown> = {};
        if (route.url === "/api/occurrences") payload = { ...content(), id: randomUUID() };
        if (route.url.endsWith("/edit")) payload = content();
        if (route.url.endsWith("/status")) payload = { status: "in_progress" };
        if (route.url.endsWith("/settings")) payload = { sigeEnabled: false };
        if (route.url.endsWith("/follow-up")) payload = { followUpDueDate: "2026-12-08" };
        if (route.url.endsWith("/notes")) payload = { text: "Acompanhamento fictício." };
        if (route.url.endsWith("/duplicate-review")) payload = { decision: "later" };
        if (route.url === "/api/students/search") payload = { q: "joao" };
        const response = await app.inject({
          method: route.method,
          url: route.url.replace(":id", record.id),
          headers: user.headers,
          ...(route.method === "POST" ? { payload } : {}),
        });
        const permitted = (permissionMatrix[route.action] as readonly Role[]).includes(role);
        const empty = ["/assign", "/follow-up", "/notes", "/delete"].some((suffix) =>
          route.url.endsWith(suffix),
        );
        const expected = permitted
          ? route.method === "POST" && route.url === "/api/occurrences"
            ? 201
            : empty
              ? 204
              : 200
          : 403;
        expect(response.statusCode).toBe(expected);
        expect(response.body).not.toMatch(/guardian|passwordHash|password_hash/);
      }
    }, 30000);
  }
  it("returns only minimal students and their current classes", async () => {
    const response = await app.inject({
      url: "/api/students/lookup",
      headers: actor("teacher").headers,
    });
    const data = studentLookupSchema.parse(response.json());
    expect(data.students).toHaveLength(120);
    expect(data.classes).toHaveLength(6);
    expect(data.students.every((student) => student.classId && student.className)).toBe(true);
  });
  it("prevents teachers reading or editing another author's occurrence, including by id", async () => {
    const own = await create();
    await expect(service.detail(otherTeacher, own.id)).rejects.toMatchObject({ statusCode: 403 });
    await expect(service.edit(otherTeacher, own.id, content())).rejects.toMatchObject({
      statusCode: 403,
    });
    const ownList = await service.list(otherTeacher, occurrenceFiltersSchema.parse({}));
    expect(ownList.items.some((row) => row.id === own.id)).toBe(false);
    const filtered = await service.list(
      actor("teacher"),
      occurrenceFiltersSchema.parse({ authorId: otherTeacher.id }),
    );
    expect(filtered.items).toHaveLength(0);
  });
  it("creates one record and one create event for concurrent retries", async () => {
    const input = { ...content(), id: randomUUID(), client_created_at: now.toISOString() };
    const results = await Promise.all([
      service.create(actor("teacher"), input),
      service.create(actor("teacher"), input),
    ]);
    expect(results[0]?.id).toBe(results[1]?.id);
    const rows = await fixture.client`SELECT id FROM occurrences WHERE id=${input.id}`;
    expect(rows).toHaveLength(1);
    expect(
      await fixture.client`SELECT id FROM audit_log WHERE action='occurrence.create' AND entity_id=${input.id}`,
    ).toHaveLength(1);
    await expect(service.create(otherTeacher, input)).rejects.toMatchObject({ statusCode: 409 });
    await expect(
      service.create(actor("teacher"), { ...input, description: "Outro conteúdo fictício." }),
    ).rejects.toMatchObject({ statusCode: 409 });
  });
  it("enforces the 24-hour window and preserves manager editing access", async () => {
    const item = await create();
    await fixture.db
      .update(occurrences)
      .set({ createdAt: new Date(now.getTime() - 24 * 60 * 60 * 1000) })
      .where(eq(occurrences.id, item.id));
    await expect(service.edit(actor("teacher"), item.id, content())).resolves.toBeDefined();
    await fixture.db
      .update(occurrences)
      .set({ createdAt: new Date(now.getTime() - 24 * 60 * 60 * 1000 - 1) })
      .where(eq(occurrences.id, item.id));
    await expect(service.edit(actor("teacher"), item.id, content())).rejects.toMatchObject({
      statusCode: 403,
    });
    await expect(service.edit(actor("coordination"), item.id, content())).resolves.toBeDefined();
  });
  it("validates state transitions and allows reopening", async () => {
    const item = await create(),
      manager = actor("coordination");
    await expect(service.status(manager, item.id, "resolved")).rejects.toMatchObject({
      code: "INVALID_STATUS_TRANSITION",
    });
    await service.status(manager, item.id, "in_progress");
    await expect(service.status(manager, item.id, "open")).rejects.toMatchObject({
      code: "INVALID_STATUS_TRANSITION",
    });
    await service.status(manager, item.id, "resolved");
    await expect(service.assign(manager, item.id)).rejects.toMatchObject({
      code: "INVALID_STATUS_TRANSITION",
    });
    await service.status(manager, item.id, "open");
    expect((await service.detail(manager, item.id)).occurrence?.status).toBe("open");
  });
  it("assumes, schedules, annotates and audits the case", async () => {
    const item = await create(),
      manager = actor("coordination");
    await service.assign(manager, item.id, "2026-12-08");
    await service.note(manager, item.id, "Contato fictício realizado.");
    await service.followUp(manager, item.id, "2026-12-10");
    await service.status(manager, item.id, "resolved");
    const detail = await service.detail(manager, item.id);
    expect(detail.occurrence?.assignedTo).toBe(manager.id);
    expect(detail.occurrence?.followUpDueDate).toBe("2026-12-10");
    expect(detail.notes[0]?.text).toBe("Contato fictício realizado.");
    for (const action of [
      "occurrence.create",
      "occurrence.assign",
      "occurrence.status",
      "occurrence.note",
      "occurrence.update",
    ]) {
      expect(detail.events.some((event) => event.action === action)).toBe(true);
    }
    const events =
      await fixture.client`SELECT action,meta FROM audit_log WHERE entity_id=${item.id}`;
    expect(events.some((e) => e.action === "occurrence.view")).toBe(true);
    expect(JSON.stringify(events)).not.toContain("Contato fictício");
    await service.remove(manager, item.id);
    await expect(service.detail(manager, item.id)).rejects.toMatchObject({ statusCode: 404 });
    const [deleted] =
      await fixture.client`SELECT deleted_at,deleted_reason FROM occurrences WHERE id=${item.id}`;
    expect(deleted?.deleted_at).not.toBeNull();
    expect(deleted?.deleted_reason).toBe("deleted");
    expect(
      await fixture.client`SELECT id FROM audit_log WHERE entity_id=${item.id} AND action='occurrence.delete'`,
    ).toHaveLength(1);
  });
  it("sorts overdue, today, future and undated returns and excludes resolved cases", async () => {
    const manager = actor("direction");
    const ids: string[] = [];
    for (const date of ["2026-12-05", "2026-12-07", "2026-12-10", null]) {
      const item = await create();
      ids.push(item.id);
      await service.assign(manager, item.id, date);
    }
    const resolved = await create();
    await service.assign(manager, resolved.id, "2026-12-01");
    await service.status(manager, resolved.id, "resolved");
    const list = await service.list(
      manager,
      occurrenceFiltersSchema.parse({ mineReturns: "true" }),
    );
    expect(list.items.filter((item) => ids.includes(item.id)).map((item) => item.id)).toEqual(ids);
    expect(list.items.every((item) => item.assignedTo === manager.id)).toBe(true);
    expect(list.items.some((item) => item.id === resolved.id)).toBe(false);
  });
  it("combines all filters and interprets dates in the school's timezone", async () => {
    const first = await service.create(actor("teacher"), {
      ...content(),
      id: randomUUID(),
      occurredAt: "2026-12-08T01:00:00Z",
    });
    const second = await service.create(actor("teacher"), {
      ...content(),
      id: randomUUID(),
      occurredAt: "2026-12-08T04:00:00Z",
    });
    if (!first || !second) throw new Error("Missing records");
    await service.assign(actor("coordination"), first.id);
    const list = await service.list(
      actor("coordination"),
      occurrenceFiltersSchema.parse({
        studentId,
        typeId,
        status: "in_progress",
        authorId: actor("teacher").id,
        assignedTo: actor("coordination").id,
        from: "2026-12-07",
        to: "2026-12-07",
      }),
    );
    expect(list.items.some((item) => item.id === first.id)).toBe(true);
    expect(list.items.some((item) => item.id === second.id)).toBe(false);
    expect(
      occurrenceFiltersSchema.safeParse({ from: "2026-12-08", to: "2026-12-07" }).success,
    ).toBe(false);
  });
  it("guards SIGE data by school configuration and authorizes configuration changes", async () => {
    const input = { ...content(), sigeRegisteredAt: now.toISOString() };
    await expect(service.create(actor("teacher"), input)).rejects.toMatchObject({
      code: "SIGE_DISABLED",
    });
    await expect(service.configure(actor("coordination"), true)).rejects.toMatchObject({
      statusCode: 403,
    });
    await service.configure(actor("direction"), true);
    const created = await service.create(actor("teacher"), input);
    expect(created?.sigeRegisteredAt?.toISOString()).toBe(now.toISOString());
    await service.configure(actor("direction"), false);
    expect((await service.options(actor("teacher"))).sigeEnabled).toBe(false);
  });
  it("searches full fictitious names with accents and typos, limits data and audits the read", async () => {
    faker.seed(4004);
    const ids: string[] = [];
    for (let i = 0; i < 24; i++) {
      const id = randomUUID();
      ids.push(id);
      await fixture.client`INSERT INTO students(id,full_name) VALUES(${id},${faker.person.fullName({ firstName: "João" })})`;
    }
    const user = actor("teacher");
    const before =
      await fixture.client`SELECT id FROM audit_log WHERE action='student.view' AND actor_id=${user.id}`;
    for (const q of ["JOAO", "João", "Joaum"]) {
      const response = await app.inject({
        method: "POST",
        url: "/api/students/search",
        headers: user.headers,
        payload: { q },
      });
      expect(response.statusCode).toBe(200);
      expect(response.headers["cache-control"]).toBe("no-store");
      const data = studentSearchResultsSchema.parse(response.json());
      expect(data.students).toHaveLength(20);
      expect(data.students.some((student) => ids.includes(student.id))).toBe(true);
      expect(response.body).not.toMatch(/guardian|registrationNumber|birthDate|password/);
    }
    const events =
      await fixture.client`SELECT id,meta FROM audit_log WHERE action='student.view' AND actor_id=${user.id}`;
    expect(events).toHaveLength(before.length + 3);
    expect(JSON.stringify(events)).not.toMatch(/JOAO|João|Joaum/);
  });
  it("validates search input and CSRF, and exposes no GET search", async () => {
    const user = actor("teacher");
    for (const payload of [
      {},
      { q: " " },
      { q: "a" },
      { q: "x".repeat(201) },
      { q: "joao", guardian: true },
    ]) {
      const response = await app.inject({
        method: "POST",
        url: "/api/students/search",
        headers: user.headers,
        payload,
      });
      expect(response.statusCode).toBe(400);
      expect(response.json().code).toBe("INVALID_INPUT");
    }
    const forbidden = await app.inject({
      method: "POST",
      url: "/api/students/search",
      headers: { cookie: user.headers.cookie ?? "" },
      payload: { q: "joao" },
    });
    expect(forbidden.statusCode).toBe(403);
    expect(forbidden.json().code).toBe("CSRF_REQUIRED");
    expect(
      (await app.inject({ url: "/api/students/search", headers: user.headers })).statusCode,
    ).toBe(404);
    const empty = await app.inject({
      method: "POST",
      url: "/api/students/search",
      headers: user.headers,
      payload: { q: "zzzzzzzzzzzzzzzzzz" },
    });
    expect(studentSearchResultsSchema.parse(empty.json()).students).toEqual([]);
  });
  it("allows correcting historical records after student or type deactivation", async () => {
    const item = await create();
    await fixture.client`UPDATE students SET active=false WHERE id=${studentId}`;
    await fixture.client`UPDATE occurrence_types SET active=false WHERE id=${typeId}`;
    try {
      const edited = await service.edit(actor("coordination"), item.id, {
        ...content(),
        description: "Correção fictícia do registro histórico.",
      });
      expect(edited?.description).toBe("Correção fictícia do registro histórico.");
      await expect(service.create(actor("teacher"), content())).rejects.toMatchObject({
        code: "INVALID_OCCURRENCE_REFERENCE",
      });
    } finally {
      await fixture.client`UPDATE students SET active=true WHERE id=${studentId}`;
      await fixture.client`UPDATE occurrence_types SET active=true WHERE id=${typeId}`;
    }
  });
  async function inlineInput() {
    const [schoolClass] = await fixture.client`SELECT id FROM school_classes LIMIT 1`;
    if (!schoolClass) throw new Error("Missing class fixture");
    return {
      ...content(),
      id: randomUUID(),
      studentId: randomUUID(),
      newStudent: { fullName: faker.person.fullName(), classId: schoolClass.id as string },
    };
  }
  it("authorizes automatic student creation only for coordination and direction", async () => {
    const missing = await app.inject({
      method: "POST",
      url: "/api/occurrences",
      headers: { "x-csrf-token": "login" },
      payload: await inlineInput(),
    });
    expect(missing.statusCode).toBe(401);
    for (const role of roleSchema.options) {
      const input = await inlineInput();
      const response = await app.inject({
        method: "POST",
        url: "/api/occurrences",
        headers: actor(role).headers,
        payload: input,
      });
      const allowed = role === "coordination" || role === "direction";
      expect(response.statusCode).toBe(allowed ? 201 : 403);
      const rows = await fixture.client`SELECT id FROM students WHERE id=${input.studentId}`;
      expect(rows).toHaveLength(allowed ? 1 : 0);
    }
  });
  it("creates one linked student and occurrence for concurrent automatic-registration retries", async () => {
    const input = await inlineInput();
    const results = await Promise.all([
      service.create(actor("coordination"), input),
      service.create(actor("coordination"), input),
    ]);
    expect(results[0]?.id).toBe(results[1]?.id);
    expect(await fixture.client`SELECT id FROM students WHERE id=${input.studentId}`).toHaveLength(
      1,
    );
    expect(
      await fixture.client`SELECT id FROM enrollments WHERE student_id=${input.studentId}`,
    ).toHaveLength(1);
    expect(
      await fixture.client`SELECT id FROM audit_log WHERE entity_id=${input.studentId} AND action='student.create'`,
    ).toHaveLength(1);
    expect(results[0]?.studentName).toBe(input.newStudent.fullName);
    await expect(
      service.create(actor("coordination"), {
        ...input,
        newStudent: { ...input.newStudent, fullName: faker.person.fullName() },
      }),
    ).rejects.toMatchObject({ code: "OCCURRENCE_ID_CONFLICT" });
  });
  it("rolls back the automatic student and audits when the occurrence cannot be saved", async () => {
    const input = { ...(await inlineInput()), typeId: randomUUID() };
    await expect(service.create(actor("direction"), input)).rejects.toMatchObject({
      code: "INVALID_OCCURRENCE_REFERENCE",
    });
    expect(await fixture.client`SELECT id FROM students WHERE id=${input.studentId}`).toHaveLength(
      0,
    );
    expect(
      await fixture.client`SELECT id FROM enrollments WHERE student_id=${input.studentId}`,
    ).toHaveLength(0);
    expect(
      await fixture.client`SELECT id FROM audit_log WHERE entity_id=${input.studentId}`,
    ).toHaveLength(0);
  });
  it("keeps homonyms distinct and refuses replacing an existing student's identity", async () => {
    const first = await inlineInput(),
      second = { ...first, id: randomUUID(), studentId: randomUUID() };
    await service.create(actor("coordination"), first);
    await service.create(actor("coordination"), second);
    expect(
      await fixture.client`SELECT id FROM students WHERE id IN (${first.studentId},${second.studentId})`,
    ).toHaveLength(2);
    await expect(
      service.create(actor("coordination"), { ...first, id: randomUUID() }),
    ).rejects.toMatchObject({ code: "STUDENT_ID_CONFLICT" });
  });
});
