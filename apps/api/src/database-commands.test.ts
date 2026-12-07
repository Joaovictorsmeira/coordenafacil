import { spawnSync } from "node:child_process";
import { expect, it, vi } from "vitest";

// Native Node startup and argon2 imports can exceed the unit-test timeout on Windows.
vi.setConfig({ testTimeout: 20000 });

function runCommand(command: string, mode: string, extra: NodeJS.ProcessEnv = {}) {
  return spawnSync(process.execPath, ["scripts/database.ts", command], {
    cwd: new URL("../../../", import.meta.url),
    encoding: "utf8",
    timeout: 15000,
    env: { ...process.env, APP_ENV: mode, STORAGE_DRIVER: "supabase", ...extra },
  });
}

it("refuses fictitious seeds in production", () => {
  const result = runCommand("seed", "production");
  expect(result.status).toBe(1);
  expect(result.stderr).toContain("Seed fictício recusado");
});

it.each(["demo", "production"])("refuses database resets in %s", (mode) => {
  const result = runCommand("reset", mode);
  expect(result.status).toBe(1);
  expect(result.stderr).toContain("Reset permitido somente em desenvolvimento");
});

it("refuses a remote Docker host before connecting", () => {
  const result = runCommand("reset", "development", { DOCKER_HOST: "ssh://invalid.example" });
  expect(result.status).toBe(1);
  expect(result.stderr).toContain("O reset exige um serviço Docker local");
});

it.each(["migrate", "reference", "seed"])("requires a connection for %s", (action) => {
  const result = runCommand(action, "development", { DATABASE_URL: "" });
  expect(result.status).toBe(1);
  expect(result.stderr).toContain("Invalid database configuration");
});

it("requires an explicit identity for the first administrator", () => {
  const admin = runCommand("admin", "development", { ADMIN_NAME: "", ADMIN_EMAIL: "" });
  expect(admin.status).toBe(1);
  expect(admin.stderr).toContain("ADMIN_INPUT_REQUIRED");
});
