import { spawn } from "node:child_process";
import { once } from "node:events";
import { seedDemo } from "../apps/api/src/db/seed.ts";
import { UserService } from "../apps/api/src/modules/users/service.ts";
import { createTestDatabase } from "../apps/api/test/database.ts";
import { publishedBaseUrl, verifyPublishedDemo } from "./published-config.ts";

export default async function setup() {
  if (process.env.E2E_BASE_URL) {
    await verifyPublishedDemo(publishedBaseUrl(process.env.E2E_BASE_URL));
    return;
  }
  const fixture = await createTestDatabase();
  let server: ReturnType<typeof spawn> | undefined;
  try {
    await seedDemo(fixture.db, "demo");
    const [direction] = await fixture.client`SELECT id FROM users WHERE role='direction'`;
    if (!direction) throw new Error("Missing demo direction");
    const temporary = await new UserService(fixture.db).create(direction.id, {
      name: "Pessoa Fictícia",
      email: "first-access@demo.example",
      role: "teacher",
    });
    process.env.E2E_PROVISIONAL_PASSWORD = temporary.temporaryPassword;
    server = spawn(
      process.execPath,
      ["--import", "./e2e/storage-fixture.ts", "apps/api/dist/server.js"],
      {
        cwd: new URL("../", import.meta.url),
        stdio: "ignore",
        windowsHide: true,
        env: {
          ...process.env,
          APP_ENV: "demo",
          STORAGE_DRIVER: "supabase",
          PORT: "4174",
          HOST: "127.0.0.1",
          AUTH_SECRET: "playwright-only-auth-secret-2026!",
          GROQ_API_KEY: "gsk_e2e_fictitious_only",
          PUBLIC_BASE_URL: "https://escola.example",
          SUPABASE_URL: "https://e2e-storage-only.supabase.co",
          SUPABASE_SECRET_KEY: "sb_secret_fictitious_e2e_storage_key",
          SUPABASE_SERVICE_ROLE_KEY: "",
          SUPABASE_CERTIFICATE_BUCKET: "certificate-files",
          DATABASE_URL: fixture.url,
        },
      },
    );
    const deadline = Date.now() + 45000;
    while (Date.now() < deadline) {
      if (server.exitCode !== null) throw new Error("Test server exited");
      try {
        const res = await fetch("http://127.0.0.1:4174/health", {
          signal: AbortSignal.timeout(1000),
        });
        if (res.ok)
          return async () => {
            if (server && server.exitCode === null) {
              server.kill();
              await once(server, "exit");
            }
            await fixture.close();
          };
      } catch {}
      await new Promise((resolve) => setTimeout(resolve, 250));
    }
    throw new Error("Test server did not become ready");
  } catch (error) {
    server?.kill();
    await fixture.close();
    throw error;
  }
}
