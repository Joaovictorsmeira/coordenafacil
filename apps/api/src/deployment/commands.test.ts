import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { expect, it } from "vitest";

const root = fileURLToPath(new URL("../../../../", import.meta.url));
const guide = readFileSync(join(root, "docs/deploy.md"), "utf8");

function removeFixture(fixture: string, tempRoot: string) {
  const target = resolve(fixture);
  if (dirname(target) !== tempRoot || !basename(target).startsWith("coordenafacil-command-env-"))
    throw new Error("Invalid temporary cleanup target");
  rmSync(target, { recursive: true });
}

it.each([
  ["scripts/database.ts migrate", "Invalid database configuration"],
  ["scripts/database.ts admin", "ADMIN_INPUT_REQUIRED"],
  ["scripts/database.ts seed", "Seed fictício recusado em produção."],
  ["scripts/check-supabase-exposure.ts", "INVALID_EXPOSURE_CONFIG"],
])(
  "documented demo command loads its env file before %s",
  (suffix, expectedError) => {
    const command = guide
      .split(/\r?\n/)
      .find((line) => line.startsWith("node --env-file=.env.demo ") && line.endsWith(suffix));
    expect(
      command,
      "The deployment guide must invoke the script directly with --env-file",
    ).toBeDefined();
    if (!command) throw new Error("Missing documented deployment command");

    const tempRoot = resolve(tmpdir());
    const fixture = mkdtempSync(join(tempRoot, "coordenafacil-command-env-"));
    try {
      // Invalid credentials and production guards stop every command before network I/O.
      const fixtureEnv = {
        APP_ENV: "production",
        STORAGE_DRIVER: "supabase",
        DATABASE_URL: "",
        ADMIN_NAME: "",
        ADMIN_EMAIL: "",
        SUPABASE_URL: "",
        SUPABASE_ANON_KEY: "",
      };
      writeFileSync(
        join(fixture, ".env.demo"),
        Object.entries(fixtureEnv)
          .map(([key, value]) => `${key}=${value}`)
          .join("\n"),
      );
      // A command that falls back to the development file must fail these assertions.
      writeFileSync(join(fixture, ".env"), "APP_ENV=development\nSTORAGE_DRIVER=local\n");
      const env = { ...process.env };
      for (const key of Object.keys(fixtureEnv)) delete env[key];
      const args = command.split(" ").slice(1);
      args[1] = resolve(root, args[1] ?? "");
      const result = spawnSync(process.execPath, args, {
        cwd: fixture,
        env,
        encoding: "utf8",
        timeout: 15000,
      });
      expect(result.error).toBeUndefined();
      expect(result.status).toBe(1);
      expect(result.stderr).toContain(expectedError);
      expect(result.stdout).not.toContain("Comando de banco concluído");
    } finally {
      removeFixture(fixture, tempRoot);
    }
  },
  20000,
);
