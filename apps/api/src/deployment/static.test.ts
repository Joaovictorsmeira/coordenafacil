import { randomUUID } from "node:crypto";
import { fileURLToPath } from "node:url";
import { afterAll, beforeAll, expect, it } from "vitest";
import { createTestDatabase } from "../../test/database.ts";
import { buildApp } from "../app.ts";
import { hashPassword } from "../auth/password.ts";
import { AuthService } from "../auth/service.ts";
import { users } from "../db/schema.ts";

let fixture: Awaited<ReturnType<typeof createTestDatabase>>,
  app: ReturnType<typeof buildApp>,
  cookie: string;
beforeAll(async () => {
  fixture = await createTestDatabase();
  const password = "Static-fixture-demo-2026!";
  await fixture.db.insert(users).values({
    id: randomUUID(),
    name: "Pessoa Fictícia",
    email: "static@demo.example",
    role: "teacher",
    mustChangePassword: false,
    passwordHash: await hashPassword(password),
  });
  const auth = new AuthService(fixture.db, "static-fixture-auth-secret-2026!");
  const session = await auth.login("static@demo.example", password, "fixture");
  cookie = `session=${session.token}`;
  app = buildApp("demo", fileURLToPath(new URL("../../test/static/", import.meta.url)), { auth });
  await app.ready();
}, 120000);
afterAll(async () => {
  if (app) await app.close();
  if (fixture) await fixture.close();
}, 30000);
it("serves the SPA on front routes with demo metadata and no caching", async () => {
  for (const url of ["/", "/index.html", "/ocorrencias/nova", "/rota-desconhecida"]) {
    const response = await app.inject(url);
    expect(response.statusCode).toBe(200);
    expect(response.headers["content-type"]).toContain("text/html");
    expect(response.headers["cache-control"]).toBe("no-store");
    expect(response.body).toContain('data-app-env="demo"');
  }
});
it("never returns SPA HTML for unknown API and health routes", async () => {
  const api = await app.inject({ url: "/api/rota-inexistente", headers: { cookie } });
  expect(api.statusCode).toBe(404);
  expect(api.headers["content-type"]).toContain("application/json");
  expect(api.json().code).toBe("NOT_FOUND");
  expect((await app.inject("/api/rota-inexistente")).statusCode).toBe(401);
  const health = await app.inject("/health/rota-inexistente");
  expect(health.statusCode).toBe(404);
  expect(health.json().code).toBe("NOT_FOUND");
});
it("keeps service worker, metadata and icon uncached and hashes immutable", async () => {
  for (const url of ["/sw.js", "/manifest.webmanifest", "/app-icon.svg"]) {
    const response = await app.inject(url);
    expect(response.statusCode).toBe(200);
    expect(response.headers["cache-control"]).toBe("no-store");
  }
  const asset = await app.inject("/assets/fixture-a1b2c3d4.js");
  expect(asset.statusCode).toBe(200);
  expect(asset.headers["cache-control"]).toContain("max-age=31536000");
  expect(asset.headers["cache-control"]).toContain("immutable");
  expect((await app.inject("/assets/missing.js")).statusCode).toBe(404);
});
