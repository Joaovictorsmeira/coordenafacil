import { spawnSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { Writable } from "node:stream";
import { permissionMatrix, type Role, roleSchema } from "@coordenafacil/shared";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createTestDatabase } from "../../test/database.ts";
import { buildApp } from "../app.ts";
import { logAudit } from "../audit/index.ts";
import { users } from "../db/schema.ts";
import { certificateRoutes } from "../modules/certificates/routes.ts";
import { dashboardRoutes } from "../modules/dashboard/routes.ts";
import { documentRoutes } from "../modules/documents/routes.ts";
import { occurrenceAssistantRoutes } from "../modules/occurrence-assistant/routes.ts";
import { occurrenceRoutes } from "../modules/occurrences/routes.ts";
import { operationsRoutes } from "../modules/operations/routes.ts";
import { studentManagementRoutes } from "../modules/students/management-routes.ts";
import { studentRoutes } from "../modules/students/routes.ts";
import { syncRoutes } from "../modules/sync/routes.ts";
import { userRoutes } from "../modules/users/routes.ts";
import { hashPassword, validatePassword } from "./password.ts";
import { authRoutes } from "./routes.ts";
import { AuthService, csrfToken, loginLimits, sessionLimits } from "./service.ts";

describe("authentication and route authorization", () => {
  let fixture: Awaited<ReturnType<typeof createTestDatabase>>;
  let auth: AuthService;
  let app: ReturnType<typeof buildApp>;
  let passwordHash: string;
  let now = new Date("2026-12-07T12:00:00Z");
  let captured = "";
  const password = "Ficticia-segura-2026!";
  const secret = "integration-test-auth-secret-2026!";
  const discovered = new Set<string>();

  beforeAll(async () => {
    fixture = await createTestDatabase();
    passwordHash = await hashPassword(password);
    auth = new AuthService(fixture.db, secret, () => now);
    app = buildApp("development", undefined, {
      auth,
      logStream: new Writable({
        write(chunk, _encoding, done) {
          captured += chunk.toString();
          done();
        },
      }),
    });
    app.addHook("onRoute", (route) => {
      const methods = Array.isArray(route.method) ? route.method : [route.method];
      for (const method of methods)
        if (
          route.url.startsWith("/api") &&
          !["/api/*", "/api"].includes(route.url) &&
          method !== "HEAD"
        )
          discovered.add(`${method} ${route.url}`);
    });
    await app.ready();
  }, 120000);
  afterAll(async () => {
    if (app) await app.close();
    if (fixture) await fixture.close();
  }, 30000);

  async function account(role: Role = "teacher", mustChangePassword = false) {
    const id = randomUUID(),
      email = `${id}@demo.example`;
    await fixture.db
      .insert(users)
      .values({ id, name: "Pessoa Fictícia", email, role, passwordHash, mustChangePassword });
    const session = await auth.login(email, password, `fixture-${id}`);
    return {
      id,
      email,
      session,
      headers: { cookie: `session=${session.token}`, "x-csrf-token": csrfToken(session.token) },
    };
  }
  const catalog = [
    ...authRoutes,
    ...userRoutes,
    { method: "GET", url: "/api/public/config", public: true } as const,
  ];
  it("includes every registered API route in the authorization matrix", () => {
    expect([...discovered].sort()).toEqual(
      [
        ...catalog,
        ...occurrenceRoutes,
        ...dashboardRoutes,
        ...operationsRoutes,
        ...occurrenceAssistantRoutes,
        ...studentRoutes,
        ...studentManagementRoutes,
        ...documentRoutes,
        ...certificateRoutes,
        ...syncRoutes,
      ]
        .map((r) => `${r.method} ${r.url}`)
        .sort(),
    );
  });
  it("protects unknown API paths and keeps CORS closed", async () => {
    expect((await app.inject("/api/not-a-route")).statusCode).toBe(401);
    for (const role of roleSchema.options) {
      const actor = await account(role);
      expect(
        (await app.inject({ url: "/api/not-a-route", headers: actor.headers })).statusCode,
      ).toBe(404);
    }
    const preflight = await app.inject({
      method: "OPTIONS",
      url: "/api/auth/login",
      headers: { origin: "https://untrusted.example", "access-control-request-method": "POST" },
    });
    expect(preflight.headers["access-control-allow-origin"]).toBeUndefined();
    expect(preflight.statusCode).toBe(401);
  });
  for (const route of catalog) {
    it(`${route.method} ${route.url} checks every role and missing sessions`, async () => {
      const target = await account();
      const payloadFor = (email: string) => {
        if (route.url.endsWith("/login")) return { email, password };
        if (route.url === "/api/auth/password")
          return { currentPassword: password, newPassword: "Nova-ficticia-2026!" };
        if (route.method === "POST" && route.url === "/api/users")
          return {
            name: "Outra Pessoa Fictícia",
            email: `${randomUUID()}@demo.example`,
            role: "teacher",
          };
        return undefined;
      };
      const url = route.url.replace(":id", target.id);
      const noSession = await app.inject({
        method: route.method,
        url,
        headers: { "x-csrf-token": "login" },
        ...(route.method === "POST" ? { payload: payloadFor(target.email) ?? {} } : {}),
      });
      expect(noSession.statusCode).toBe("public" in route && route.public ? 200 : 401);
      for (const role of roleSchema.options) {
        const actor = await account(role);
        const headers = route.url.endsWith("/login") ? { "x-csrf-token": "login" } : actor.headers;
        const response = await app.inject({
          method: route.method,
          url,
          headers,
          ...(route.method === "POST" ? { payload: payloadFor(actor.email) ?? {} } : {}),
        });
        const allowed =
          !("action" in route) ||
          (permissionMatrix[route.action] as readonly string[]).includes(role);
        expect(response.statusCode).toBe(
          allowed
            ? route.url.endsWith("/logout") || route.url.endsWith("/deactivate")
              ? 204
              : route.url === "/api/users" && route.method === "POST"
                ? 201
                : 200
            : 403,
        );
        expect(response.body).not.toMatch(/password_hash|passwordHash|\$argon2/);
      }
    }, 30000);
  }
  it("uses secure HttpOnly SameSite cookies in published environments", async () => {
    const actor = await account();
    const published = buildApp("demo", undefined, { auth });
    try {
      const res = await published.inject({
        method: "POST",
        url: "/api/auth/login",
        headers: { "x-csrf-token": "login" },
        payload: { email: actor.email, password },
      });
      expect(res.statusCode).toBe(200);
      expect(res.headers["set-cookie"]).toContain("HttpOnly");
      expect(res.headers["set-cookie"]).toContain("Secure");
      expect(res.headers["set-cookie"]).toContain("SameSite=Lax");
    } finally {
      await published.close();
    }
  });
  it("returns the same login failure for unknown, invalid and deactivated accounts", async () => {
    const actor = await account();
    const bodies = [];
    for (const input of [
      { email: actor.email, password: "incorrect" },
      { email: `${randomUUID()}@demo.example`, password },
    ]) {
      const res = await app.inject({
        method: "POST",
        url: "/api/auth/login",
        headers: { "x-csrf-token": "login" },
        payload: input,
      });
      expect(res.statusCode).toBe(401);
      bodies.push(res.body);
    }
    await fixture.db.update(users).set({ active: false }).where(eq(users.id, actor.id));
    const disabled = await app.inject({
      method: "POST",
      url: "/api/auth/login",
      headers: { "x-csrf-token": "login" },
      payload: { email: actor.email, password },
    });
    expect(disabled.statusCode).toBe(401);
    expect(bodies[0]).toBe(bodies[1]);
    expect(disabled.body).toBe(bodies[0]);
    expect((await app.inject({ url: "/api/auth/me", headers: actor.headers })).statusCode).toBe(
      401,
    );
  });
  it("blocks the account and IP pair progressively and survives service recreation", async () => {
    const actor = await account();
    const ip = "fixture-blocked";
    for (let i = 0; i < loginLimits.failures; i++)
      await expect(auth.login(actor.email, "wrong", ip)).rejects.toMatchObject({
        code: "INVALID_CREDENTIALS",
      });
    const restarted = new AuthService(fixture.db, secret, () => now);
    await expect(restarted.login(actor.email, password, ip)).rejects.toMatchObject({
      code: "INVALID_CREDENTIALS",
    });
    now = new Date(now.getTime() + loginLimits.waitMs + 1);
    await expect(restarted.login(actor.email, "wrong", ip)).rejects.toMatchObject({
      code: "INVALID_CREDENTIALS",
    });
    now = new Date(now.getTime() + loginLimits.waitMs + 1);
    await expect(restarted.login(actor.email, password, ip)).rejects.toMatchObject({
      code: "INVALID_CREDENTIALS",
    });
    now = new Date(now.getTime() + loginLimits.waitMs + 1);
    expect((await restarted.login(actor.email, password, ip)).user.id).toBe(actor.id);
    const rows = await fixture.client`SELECT key FROM login_throttles`;
    expect(rows.every((r) => /^[a-f0-9]{64}$/.test(r.key))).toBe(true);
  });
  it("limits login traffic by IP independently of account", async () => {
    for (let i = 0; i < 21; i++) {
      const res = await app.inject({
        method: "POST",
        url: "/api/auth/login",
        remoteAddress: "10.9.8.7",
        headers: { "x-csrf-token": "login" },
        payload: { email: `missing-${i}@demo.example`, password },
      });
      expect(res.statusCode).toBe(i < 20 ? 401 : 429);
    }
  }, 30000);
  it("expires sessions absolutely and after inactivity", async () => {
    const actor = await account();
    const hash = actor.session.id;
    const row = await fixture.client`SELECT id FROM sessions WHERE id=${hash}`;
    expect(row[0]?.id).not.toBe(actor.session.token);
    now = new Date(now.getTime() + sessionLimits.idleMs);
    expect((await app.inject({ url: "/api/auth/me", headers: actor.headers })).statusCode).toBe(
      401,
    );
    const active = await account();
    for (let i = 0; i < 11; i++) {
      now = new Date(now.getTime() + 60 * 60 * 1000);
      expect((await app.inject({ url: "/api/auth/me", headers: active.headers })).statusCode).toBe(
        200,
      );
    }
    now = new Date(now.getTime() + 60 * 60 * 1000);
    expect((await app.inject({ url: "/api/auth/me", headers: active.headers })).statusCode).toBe(
      401,
    );
  });
  it("requires password change before business routes and rotates all sessions", async () => {
    const actor = await account("direction", true);
    const extra = await auth.login(actor.email, password, "another-fixture");
    const denied = await app.inject({ url: "/api/users", headers: actor.headers });
    expect(denied.statusCode).toBe(403);
    expect(denied.json().code).toBe("PASSWORD_CHANGE_REQUIRED");
    const changed = await app.inject({
      method: "POST",
      url: "/api/auth/password",
      headers: actor.headers,
      payload: { currentPassword: password, newPassword: "Senha-nova-ficticia-2026!" },
    });
    expect(changed.statusCode).toBe(200);
    expect(changed.json().user.mustChangePassword).toBe(false);
    expect(changed.json().csrfToken).not.toBe(csrfToken(actor.session.token));
    expect(await auth.authenticate(extra.token)).toBeNull();
    expect(await auth.authenticate(actor.session.token)).toBeNull();
    expect(
      (await auth.login(actor.email, "Senha-nova-ficticia-2026!", "after-change")).user
        .mustChangePassword,
    ).toBe(false);
  });
  it("rejects common passwords and missing or cross-session CSRF headers", async () => {
    for (const word of ["1234567890", "password123", "short", "          ", "         a"])
      expect(() => validatePassword(word)).toThrow();
    const actor = await account(),
      other = await account();
    for (const headers of [
      { cookie: actor.headers.cookie },
      { ...actor.headers, "x-csrf-token": other.headers["x-csrf-token"] },
    ]) {
      expect(
        (await app.inject({ method: "POST", url: "/api/auth/logout", headers })).statusCode,
      ).toBe(403);
    }
    expect(
      (
        await app.inject({
          method: "POST",
          url: "/api/auth/login",
          payload: { email: actor.email, password },
        })
      ).statusCode,
    ).toBe(403);
    const weak = await app.inject({
      method: "POST",
      url: "/api/auth/password",
      headers: actor.headers,
      payload: { currentPassword: password, newPassword: "password123" },
    });
    expect(weak.statusCode).toBe(400);
    expect(weak.json().code).toBe("WEAK_PASSWORD");
  });
  it("returns a provisional password only when creating or resetting a user and invalidates sessions", async () => {
    const direction = await account("direction");
    const created = await app.inject({
      method: "POST",
      url: "/api/users",
      headers: direction.headers,
      payload: { name: "Pessoa Fictícia", email: `${randomUUID()}@demo.example`, role: "teacher" },
    });
    expect(created.statusCode).toBe(201);
    const body = created.json();
    const session = await auth.login(body.user.email, body.temporaryPassword, "new-user");
    expect(session.user.mustChangePassword).toBe(true);
    const list = await app.inject({ url: "/api/users", headers: direction.headers });
    expect(list.statusCode).toBe(200);
    expect(list.body).not.toContain(body.temporaryPassword);
    expect(list.body).not.toContain("temporaryPassword");
    const reset = await app.inject({
      method: "POST",
      url: `/api/users/${body.user.id}/password-reset`,
      headers: direction.headers,
    });
    expect(reset.statusCode).toBe(200);
    expect(reset.json().temporaryPassword).not.toBe(body.temporaryPassword);
    expect(await auth.authenticate(session.token)).toBeNull();
    const newSession = await auth.login(
      body.user.email,
      reset.json().temporaryPassword,
      "reset-user",
    );
    const disabled = await app.inject({
      method: "POST",
      url: `/api/users/${body.user.id}/deactivate`,
      headers: direction.headers,
    });
    expect(disabled.statusCode).toBe(204);
    expect(await auth.authenticate(newSession.token)).toBeNull();
  });
  it("creates the first direction account exactly once through the CLI", () => {
    // Existing direction users exercise the guard without creating or printing another secret.
    const res = spawnSync(
      process.execPath,
      ["--env-file-if-exists=.env", "scripts/database.ts", "admin"],
      {
        cwd: new URL("../../../../", import.meta.url),
        encoding: "utf8",
        timeout: 15000,
        env: {
          ...process.env,
          APP_ENV: "demo",
          STORAGE_DRIVER: "supabase",
          DATABASE_URL: fixture.url,
          ADMIN_NAME: "Direção Fictícia",
          ADMIN_EMAIL: "first@demo.example",
        },
      },
    );
    expect(res.status).toBe(1);
    expect(res.stderr).toContain("ADMIN_EXISTS");
    expect(res.stdout).not.toMatch(/[\w-]{24}/);
  }, 20000);
  it("bootstraps an empty database through the CLI and prints one temporary password", async () => {
    const empty = await createTestDatabase();
    try {
      const result = spawnSync(process.execPath, ["scripts/database.ts", "admin"], {
        cwd: new URL("../../../../", import.meta.url),
        encoding: "utf8",
        timeout: 15000,
        env: {
          ...process.env,
          APP_ENV: "production",
          STORAGE_DRIVER: "supabase",
          DATABASE_URL: empty.url,
          ADMIN_NAME: "Direção Fictícia",
          ADMIN_EMAIL: "bootstrap@demo.example",
        },
      });
      expect(result.status).toBe(0);
      const lines = result.stdout.trim().split(/\r?\n/);
      expect(lines.filter((line) => /^[\w-]{24}$/.test(line))).toHaveLength(1);
      const initial = new AuthService(empty.db, secret);
      const session = await initial.login(
        "bootstrap@demo.example",
        lines[0] ?? "",
        "bootstrap-test",
      );
      expect(session.user.role).toBe("direction");
      expect(session.user.mustChangePassword).toBe(true);
      const rows = await empty.client`SELECT action FROM audit_log WHERE action='user.create'`;
      expect(rows).toHaveLength(1);
    } finally {
      await empty.close();
    }
  }, 30000);
  it("audits authentication and user management without sensitive metadata or application logs", async () => {
    const events = await fixture.client`SELECT action,meta FROM audit_log`;
    for (const action of [
      "auth.login",
      "auth.login_failed",
      "auth.logout",
      "auth.password_change",
      "user.create",
      "user.list",
      "user.deactivate",
      "user.password_reset",
    ]) {
      expect(events.some((e) => e.action === action)).toBe(true);
    }
    expect(JSON.stringify(events)).not.toMatch(/@demo.example|passwordHash|\$argon2/);
    app.log.info(
      {
        email: "private@demo.example",
        password: "secret-value",
        passwordHash: "secret-hash",
        temporaryPassword: "temporary-value",
      },
      "Redaction test",
    );
    expect(captured).not.toMatch(
      /@demo.example|Ficticia-segura|secret-value|secret-hash|temporary-value|\$argon2/,
    );
    await expect(
      logAudit(fixture.db, {
        actor: null,
        action: "auth.login",
        entity: "auth",
        meta: { reason: "blocked", email: "private@demo.example" } as { reason: "blocked" },
      }),
    ).rejects.toThrow();
  });
});
