import { randomUUID } from "node:crypto";
import { Writable } from "node:stream";
import {
  type DashboardKind,
  dashboardKindSchema,
  dashboardListSchema,
  dashboardSchema,
  type Role,
  roleSchema,
  studentTimelineSchema,
} from "@coordenafacil/shared";
import { fakerPT_BR as faker } from "@faker-js/faker";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { createTestDatabase } from "../../../test/database.ts";
import { buildApp } from "../../app.ts";
import { hashPassword } from "../../auth/password.ts";
import { AuthService, csrfToken } from "../../auth/service.ts";
import {
  auditLog,
  medicalCertificates,
  occurrences,
  occurrenceTypes,
  settings,
  students,
  users,
} from "../../db/schema.ts";
import { dashboardRoutes } from "./routes.ts";

describe("coordination dashboard", () => {
  let fixture: Awaited<ReturnType<typeof createTestDatabase>>, app: ReturnType<typeof buildApp>;
  const now = new Date("2026-12-12T02:30:00Z"); // Still December 11 in the school's timezone.
  const studentIds = [randomUUID(), randomUUID(), randomUUID()] as const,
    serious = randomUUID(),
    info = randomUUID();
  const actors = new Map<Role, { id: string; headers: Record<string, string> }>();
  let captured = "";
  function actor(role: Role = "coordination") {
    const value = actors.get(role);
    if (!value) throw new Error("MISSING_ACTOR");
    return value;
  }
  beforeAll(async () => {
    fixture = await createTestDatabase();
    const auth = new AuthService(fixture.db, "dashboard-only-test-secret-2026!!", () => now);
    const password = "Ficticia-segura-2026!",
      passwordHash = await hashPassword(password);
    for (const role of roleSchema.options) {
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
      actors.set(role, {
        id,
        headers: { cookie: `session=${session.token}`, "x-csrf-token": csrfToken(session.token) },
      });
    }
    await fixture.db
      .insert(students)
      .values(studentIds.map((id) => ({ id, fullName: faker.person.fullName() })));
    await fixture.db.insert(occurrenceTypes).values([
      { id: serious, name: "Tipo fictício grave", severity: "serious" },
      { id: info, name: "Tipo fictício leve", severity: "info" },
    ]);
    app = buildApp("development", undefined, {
      auth,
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
  beforeEach(async () => {
    await fixture.db.delete(medicalCertificates);
    await fixture.db.delete(occurrences);
    for (const [key, value] of Object.entries({
      timezone: "America/Sao_Paulo",
      sige_enabled: false,
      dashboard_limits: { repeatThreshold: 3, overdueDays: 7 },
    })) {
      await fixture.db
        .insert(settings)
        .values({ key, value })
        .onConflictDoUpdate({ target: settings.key, set: { value } });
    }
  });
  async function occurrence(input: Partial<typeof occurrences.$inferInsert> = {}) {
    const id = randomUUID();
    await fixture.db.insert(occurrences).values({
      id,
      studentId: studentIds[0] ?? "",
      typeId: serious,
      occurredAt: now,
      createdAt: now,
      createdBy: actor().id,
      ...input,
    });
    return input.id ?? id;
  }
  async function certificate(
    createdAt: Date,
    input: Partial<typeof medicalCertificates.$inferInsert> = {},
  ) {
    const id = randomUUID();
    await fixture.db.insert(medicalCertificates).values({
      id,
      studentId: studentIds[0] ?? "",
      startDate: "2026-01-01",
      endDate: "2026-01-02",
      registeredBy: actor().id,
      requestDigest: "fixture-only",
      createdAt,
      ...input,
    });
    return id;
  }
  async function summary() {
    const res = await app.inject({
      method: "GET",
      url: "/api/dashboard",
      headers: actor().headers,
    });
    expect(res.statusCode, res.body).toBe(200);
    return dashboardSchema.parse(res.json());
  }
  async function list(kind: DashboardKind, page = 1) {
    const res = await app.inject({
      method: "GET",
      url: `/api/dashboard/list?kind=${kind}&page=${page}`,
      headers: actor().headers,
    });
    expect(res.statusCode, res.body).toBe(200);
    return dashboardListSchema.parse(res.json());
  }
  async function expectGroup(kind: DashboardKind, ids: readonly string[]) {
    const dashboard = await summary(),
      result = await list(kind);
    expect(dashboard.counters.find((c) => c.kind === kind)?.count).toBe(ids.length);
    expect(result.total).toBe(ids.length);
    expect(result.items.map((r) => r.id).sort()).toEqual([...ids].sort());
  }
  it.each(dashboardRoutes)("$method $url enforces session, all roles and CSRF", async (route) => {
    const url =
      route.url.replace(":id", studentIds[0] ?? "") +
      (route.url.endsWith("/list") ? "?kind=open" : "");
    const request = {
      method: route.method,
      url,
      ...(route.method === "POST" ? { payload: { repeatThreshold: 3, overdueDays: 7 } } : {}),
    };
    expect((await app.inject(request)).statusCode).toBe(401);
    for (const role of roleSchema.options) {
      const allowed =
        route.action === "settings.manage"
          ? role === "direction"
          : role === "direction" || role === "coordination";
      expect((await app.inject({ ...request, headers: actor(role).headers })).statusCode).toBe(
        allowed ? 200 : 403,
      );
    }
    if (route.method === "POST")
      expect(
        (
          await app.inject({
            ...request,
            headers: { cookie: actor("direction").headers.cookie ?? "" },
          })
        ).statusCode,
      ).toBe(403);
  });
  it("counts statuses and excludes deleted and withdrawn rows", async () => {
    const open = await occurrence(),
      progress = await occurrence({ status: "in_progress" }),
      resolved = await occurrence({ status: "resolved" });
    await occurrence({ deletedAt: now, deletedReason: "deleted" });
    await occurrence({ deletedAt: now, deletedReason: "withdrawn_duplicate" });
    await expectGroup("open", [open]);
    await expectGroup("in_progress", [progress]);
    await expectGroup("resolved", [resolved]);
  });
  it("uses N inclusive and 30 school calendar days, with exact midnight and no future facts", async () => {
    await occurrence({ occurredAt: new Date("2026-11-12T03:00:00Z") });
    await occurrence();
    await occurrence({ status: "resolved" });
    await occurrence({
      studentId: studentIds[1],
      occurredAt: new Date("2026-11-12T02:59:59.999Z"),
    });
    await occurrence({ studentId: studentIds[1] });
    await occurrence({ studentId: studentIds[1] });
    await occurrence({ studentId: studentIds[2], occurredAt: new Date(now.getTime() + 1) });
    await occurrence({ studentId: studentIds[2] });
    await occurrence({ studentId: studentIds[2] });
    await occurrence({ studentId: studentIds[2], deletedAt: now, deletedReason: "deleted" });
    await expectGroup("repeated", [studentIds[0] ?? ""]);
    expect((await list("repeated")).items[0]?.count).toBe(3);
    await fixture.db
      .update(settings)
      .set({ value: { repeatThreshold: 2, overdueDays: 7 } })
      .where(eq(settings.key, "dashboard_limits"));
    await expectGroup("repeated", studentIds);
  });
  it("uses strictly more than the configured age, unresolved serious cases and registration time", async () => {
    const boundary = new Date(now.getTime() - 7 * 86400000);
    const open = await occurrence({ createdAt: new Date(boundary.getTime() - 1) });
    const progress = await occurrence({
      createdAt: new Date(boundary.getTime() - 1),
      status: "in_progress",
    });
    await occurrence({ createdAt: boundary });
    await occurrence({ createdAt: new Date(boundary.getTime() - 1), status: "resolved" });
    await occurrence({ createdAt: new Date(boundary.getTime() - 1), typeId: info });
    await occurrence({ occurredAt: new Date("2025-01-01T00:00:00Z") });
    await expectGroup("overdue", [open, progress]);
    await fixture.db
      .update(settings)
      .set({ value: { repeatThreshold: 3, overdueDays: 8 } })
      .where(eq(settings.key, "dashboard_limits"));
    await expectGroup("overdue", []);
  });
  it("includes only unresolved cases without an assignee", async () => {
    const a = await occurrence(),
      b = await occurrence({ status: "in_progress" });
    await occurrence({ assignedTo: actor().id });
    await occurrence({ status: "resolved" });
    await expectGroup("unassigned", [a, b]);
  });
  it("uses the certificate registration date across the 7-day school-day boundary", async () => {
    const first = await certificate(new Date("2026-12-05T03:00:00Z")),
      last = await certificate(now);
    await certificate(new Date("2026-12-05T02:59:59.999Z"));
    await certificate(new Date(now.getTime() + 1));
    await certificate(now, { deletedAt: now });
    await expectGroup("certificates", [first, last]);
    await fixture.db.update(settings).set({ value: "UTC" }).where(eq(settings.key, "timezone"));
    await expectGroup("certificates", [last]);
  });
  it("hides SIGE when disabled and includes serious unregistered cases of any status when enabled", async () => {
    expect((await summary()).counters.some((c) => c.kind === "sige")).toBe(false);
    expect(
      (
        await app.inject({
          method: "GET",
          url: "/api/dashboard/list?kind=sige",
          headers: actor().headers,
        })
      ).statusCode,
    ).toBe(400);
    await fixture.db.update(settings).set({ value: true }).where(eq(settings.key, "sige_enabled"));
    const a = await occurrence(),
      b = await occurrence({ status: "resolved" });
    await occurrence({ typeId: info });
    await occurrence({ sigeRegisteredAt: now });
    await expectGroup("sige", [a, b]);
  });
  it("paginates a stable shared relation with no missing or repeated records", async () => {
    const ids = [];
    for (let i = 0; i < 23; i++) ids.push(await occurrence());
    const first = await list("open"),
      second = await list("open", 2);
    expect(first.total).toBe(23);
    expect(first.items).toHaveLength(20);
    expect(first.hasMore).toBe(true);
    expect(second.items).toHaveLength(3);
    expect(second.hasMore).toBe(false);
    expect([...first.items, ...second.items].map((r) => r.id).sort()).toEqual(ids.sort());
    expect((await summary()).counters.find((c) => c.kind === "open")?.count).toBe(23);
  });
  it("unifies and orders the student timeline, excluding other pupils and deleted records", async () => {
    const old = await occurrence({ occurredAt: new Date("2026-11-01T00:00:00Z") });
    const recent = await certificate(now);
    await occurrence({ studentId: studentIds[1] });
    await certificate(now, { deletedAt: now });
    await occurrence({ deletedAt: now, deletedReason: "deleted" });
    const res = await app.inject({
      method: "GET",
      url: `/api/students/${studentIds[0]}/timeline`,
      headers: actor().headers,
    });
    expect(res.statusCode, res.body).toBe(200);
    const timeline = studentTimelineSchema.parse(res.json());
    expect(timeline.items.map((r) => r.id)).toEqual([recent, old]);
    expect(timeline.total).toBe(2);
    expect(timeline.items.map((r) => r.kind)).toEqual(["certificate", "occurrence"]);
    expect(res.body).not.toContain("requestDigest");
    expect(res.body).not.toContain("description");
    expect(
      (
        await app.inject({
          method: "GET",
          url: `/api/students/${randomUUID()}/timeline`,
          headers: actor().headers,
        })
      ).statusCode,
    ).toBe(404);
  });
  it("validates filters and limits, persists settings and fails closed on invalid configuration", async () => {
    for (const query of ["kind=invalid", "kind=open&page=0", "kind=open&studentName=private"])
      expect(
        (
          await app.inject({
            method: "GET",
            url: `/api/dashboard/list?${query}`,
            headers: actor().headers,
          })
        ).statusCode,
      ).toBe(400);
    for (const value of [
      { repeatThreshold: 0, overdueDays: 7 },
      { repeatThreshold: 3, overdueDays: 366 },
      { repeatThreshold: 1.5, overdueDays: 7 },
    ])
      expect(
        (
          await app.inject({
            method: "POST",
            url: "/api/dashboard/settings",
            headers: actor("direction").headers,
            payload: value,
          })
        ).statusCode,
      ).toBe(400);
    expect(
      (
        await app.inject({
          method: "POST",
          url: "/api/dashboard/settings",
          headers: actor("direction").headers,
          payload: { repeatThreshold: 5, overdueDays: 10 },
        })
      ).statusCode,
    ).toBe(200);
    expect((await summary()).settings).toEqual({ repeatThreshold: 5, overdueDays: 10 });
    await fixture.db
      .update(settings)
      .set({ value: { repeatThreshold: "bad" } })
      .where(eq(settings.key, "dashboard_limits"));
    expect(
      (await app.inject({ method: "GET", url: "/api/dashboard", headers: actor().headers }))
        .statusCode,
    ).toBe(500);
  });
  it("paginates the unified timeline deterministically even when both tables share an id and timestamp", async () => {
    const ids = [];
    for (let i = 0; i < 12; i++) {
      const id = await occurrence();
      ids.push(`occurrence:${id}`);
      if (i < 11) {
        await certificate(now, { id });
        ids.push(`certificate:${id}`);
      }
    }
    const items = [];
    for (const page of [1, 2]) {
      const res = await app.inject({
        method: "GET",
        url: `/api/students/${studentIds[0]}/timeline?page=${page}`,
        headers: actor().headers,
      });
      expect(res.statusCode, res.body).toBe(200);
      const data = studentTimelineSchema.parse(res.json());
      expect(data.total).toBe(23);
      expect(data.items).toHaveLength(page === 1 ? 20 : 3);
      expect(data.hasMore).toBe(page === 1);
      items.push(...data.items.map((item) => `${item.kind}:${item.id}`));
    }
    expect(items.sort()).toEqual(ids.sort());
  });
  it("does not release private data or save settings if auditing fails", async () => {
    await occurrence();
    await fixture.client`CREATE FUNCTION dashboard_fail_audit() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'FIXTURE_AUDIT_FAILURE'; END; $$`;
    await fixture.client`CREATE TRIGGER dashboard_fail_audit BEFORE INSERT ON audit_log FOR EACH ROW EXECUTE FUNCTION dashboard_fail_audit()`;
    try {
      for (const url of [
        "/api/dashboard",
        "/api/dashboard/list?kind=open",
        `/api/students/${studentIds[0]}/timeline`,
      ]) {
        const res = await app.inject({ method: "GET", url, headers: actor().headers });
        expect(res.statusCode).toBe(500);
        expect(res.body).not.toContain("studentName");
      }
      expect(
        (
          await app.inject({
            method: "POST",
            url: "/api/dashboard/settings",
            headers: actor("direction").headers,
            payload: { repeatThreshold: 6, overdueDays: 10 },
          })
        ).statusCode,
      ).toBe(500);
      const [value] = await fixture.db
        .select()
        .from(settings)
        .where(eq(settings.key, "dashboard_limits"));
      expect(value?.value).toEqual({ repeatThreshold: 3, overdueDays: 7 });
    } finally {
      await fixture.client`DROP TRIGGER dashboard_fail_audit ON audit_log`;
      await fixture.client`DROP FUNCTION dashboard_fail_audit()`;
    }
  });
  it("audits aggregates and each returned private record without contents in logs or metadata", async () => {
    const id = await occurrence({ description: "PRIVATE_FICTITIOUS_DESCRIPTION" });
    const cert = await certificate(now, { notes: "PRIVATE_FICTITIOUS_NOTES" });
    await summary();
    await list("open");
    await list("certificates");
    const events = await fixture.db.select().from(auditLog);
    expect(events.some((e) => e.action === "dashboard.view")).toBe(true);
    expect(events.some((e) => e.action === "occurrence.view" && e.entityId === id)).toBe(true);
    expect(events.some((e) => e.action === "certificate.view" && e.entityId === cert)).toBe(true);
    expect(events.every((e) => Object.keys(e.meta as object).length === 0)).toBe(true);
    const serialized = JSON.stringify(events, (_key, value) =>
      typeof value === "bigint" ? value.toString() : value,
    );
    expect(serialized + captured).not.toContain("PRIVATE_FICTITIOUS");
    expect(dashboardKindSchema.options).toHaveLength(8);
  });
});
