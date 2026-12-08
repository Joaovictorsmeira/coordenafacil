import { defineConfig } from "@playwright/test";
import { publishedBaseUrl } from "./e2e/published-config.ts";

const remote = process.env.E2E_BASE_URL ? publishedBaseUrl(process.env.E2E_BASE_URL) : undefined;
export default defineConfig({
  testDir: "./e2e",
  testMatch: remote ? "**/published.spec.ts" : "**/*.spec.ts",
  globalSetup: "./e2e/global-setup.ts",
  workers: 1,
  use: {
    baseURL: remote ?? "http://127.0.0.1:4174",
    browserName: "chromium",
    trace: remote ? "off" : "retain-on-failure",
  },
});
