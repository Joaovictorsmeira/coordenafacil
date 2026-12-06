import { spawnSync } from "node:child_process";
import { expect, it } from "vitest";

function runCommand(command: string, mode: string, extra: NodeJS.ProcessEnv = {}) {
  return spawnSync(process.execPath, ["scripts/database.ts", command], {
    cwd: new URL("../../../", import.meta.url),
    encoding: "utf8",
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

it.each([
  ["migrate", "nenhuma migration"],
  ["seed", "nenhum conjunto de dados fictícios"],
  ["reference", "nenhum dado de referência"],
])("reports the initial state for %s", (action, notice) => {
  const result = runCommand(action, "development");
  expect(result.status).toBe(0);
  expect(result.stdout).toContain(notice);
});

it("reports that user management is pending", () => {
  const admin = runCommand("admin", "development");
  expect(admin.status).toBe(1);
  expect(admin.stderr).toContain("criação de contas");
});
