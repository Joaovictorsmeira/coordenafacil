import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./e2e-spikes",
  workers: 1,
  use: { baseURL: "http://127.0.0.1:5175", browserName: "chromium", trace: "retain-on-failure" },
  webServer: {
    command: "pnpm --filter @coordenafacil/web spike:dictation",
    url: "http://127.0.0.1:5175",
    reuseExistingServer: false,
    timeout: 45000,
  },
});
