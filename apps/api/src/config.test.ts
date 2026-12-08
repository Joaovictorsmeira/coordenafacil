import { spawnSync } from "node:child_process";
import { describe, expect, it } from "vitest";
import { readAuthSecret, readConfig, readDatabaseUrl } from "./config.ts";

describe("application environment", () => {
  it("requires an authentication secret in published environments", () => {
    for (const APP_ENV of ["demo", "production"]) {
      expect(() => readAuthSecret({ APP_ENV })).toThrow("Invalid authentication configuration");
      expect(() => readAuthSecret({ APP_ENV, AUTH_SECRET: "short" })).toThrow();
      expect(
        readAuthSecret({ APP_ENV, AUTH_SECRET: "fixture-auth-secret-with-32-characters" }),
      ).toHaveLength(38);
    }
    expect(
      readAuthSecret({ APP_ENV: "development", AUTH_SECRET: "" }).length,
    ).toBeGreaterThanOrEqual(32);
  });
  it("restricts integration tests to the local test database", () => {
    expect(readDatabaseUrl({}, true)).toContain("/coordenafacil_test");
    for (const value of [
      "postgresql://example.invalid/coordenafacil_test",
      "postgresql://localhost/coordenafacil_dev",
      "postgresql://localhost/coordenafacil_test?host=example.invalid",
      "https://localhost/coordenafacil_test",
    ]) {
      expect(() => readDatabaseUrl({ TEST_DATABASE_URL: value }, true)).toThrow();
    }
  });
  it("uses APP_ENV independently of NODE_ENV", () => {
    expect(
      readConfig({ APP_ENV: "demo", NODE_ENV: "production", STORAGE_DRIVER: "supabase" }).APP_ENV,
    ).toBe("demo");
    expect(readConfig({ APP_ENV: "development" }).STORAGE_DRIVER).toBe("local");
  });

  it.each(["demo", "production"])("requires private storage in %s", (mode) => {
    expect(() => readConfig({ APP_ENV: mode, STORAGE_DRIVER: "local" })).toThrow("STORAGE_DRIVER");
    expect(readConfig({ APP_ENV: mode, STORAGE_DRIVER: "supabase" }).APP_ENV).toBe(mode);
  });

  it("rejects missing environments and invalid ports", () => {
    expect(() => readConfig({})).toThrow("APP_ENV");
    expect(() => readConfig({ APP_ENV: "development", PORT: "0" })).toThrow("PORT");
  });
  it.each(["demo", "production"])(
    "exits before loading the app with local storage in %s",
    (APP_ENV) => {
      const marker = "fixture-must-not-appear-in-errors";
      const child = spawnSync(process.execPath, ["src/server.ts"], {
        cwd: new URL("../", import.meta.url),
        env: {
          ...process.env,
          APP_ENV,
          STORAGE_DRIVER: "local",
          AUTH_SECRET: marker,
          DATABASE_URL: marker,
        },
        timeout: 15000,
        encoding: "utf8",
      });
      expect(child.error).toBeUndefined();
      expect(child.status).toBe(1);
      expect(child.stderr).toContain("STORAGE_DRIVER");
      expect(child.stdout).not.toContain("CoordenaFácil:");
      expect(child.stderr).not.toContain(marker);
    },
    20000,
  );

  it("exits before listening when APP_ENV is invalid", () => {
    const child = spawnSync(process.execPath, ["src/server.ts"], {
      cwd: new URL("../", import.meta.url),
      env: { ...process.env, APP_ENV: "invalid" },
      timeout: 15000,
      encoding: "utf8",
    });
    expect(child.error).toBeUndefined();
    expect(child.status).toBe(1);
    expect(child.stderr).toContain("Invalid environment configuration: APP_ENV");
  }, 20000);
});
