import { defineConfig } from "@playwright/test";

const baseURL = "http://127.0.0.1:4174";
export default defineConfig({
  testDir: "./e2e",
  use: { baseURL, browserName: "chromium", trace: "retain-on-failure" },
  webServer: {
    command: "node apps/api/dist/server.js",
    url: `${baseURL}/health`,
    env: {
      APP_ENV: "demo",
      STORAGE_DRIVER: "supabase",
      PORT: "4174",
      HOST: "127.0.0.1",
      AUTH_SECRET: "playwright-only-auth-secret-2026!",
      DATABASE_URL: "postgresql://coordenafacil:local_dev@127.0.0.1:5432/coordenafacil_test",
    },
    reuseExistingServer: false,
  },
});
