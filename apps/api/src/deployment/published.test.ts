import { expect, it, vi } from "vitest";
import setup from "../../../../e2e/global-setup.ts";
import { publishedBaseUrl, verifyPublishedDemo } from "../../../../e2e/published-config.ts";
import { createTestDatabase } from "../../test/database.ts";

vi.mock("../../test/database.ts", () => ({
  createTestDatabase: vi.fn(() => {
    throw new Error("Database setup must not run remotely");
  }),
}));

it("restricts remote smoke URLs to an origin without credentials and HTTPS outside localhost", () => {
  expect(publishedBaseUrl("https://fixture.onrender.com")).toBe("https://fixture.onrender.com");
  expect(publishedBaseUrl("http://127.0.0.1:4174")).toBe("http://127.0.0.1:4174");
  for (const value of [
    "http://fixture.example",
    "https://user:secret@fixture.example",
    "https://fixture.example/path",
    "https://fixture.example?token=secret",
    "invalid",
  ])
    expect(() => publishedBaseUrl(value)).toThrow("Invalid E2E_BASE_URL");
});
it("refuses to exercise accounts or create records outside demo", async () => {
  vi.stubGlobal("fetch", async (url: URL) =>
    Response.json(url.pathname === "/health" ? { status: "ok" } : { environment: "production" }),
  );
  try {
    await expect(verifyPublishedDemo("https://fixture.example")).rejects.toThrow("APP_ENV=demo");
  } finally {
    vi.unstubAllGlobals();
  }
});
it("remote setup verifies demo without opening a database or running migrations", async () => {
  vi.stubEnv("E2E_BASE_URL", "https://fixture.onrender.com");
  vi.stubGlobal("fetch", async (url: URL) =>
    Response.json(url.pathname === "/health" ? { status: "ok" } : { environment: "demo" }),
  );
  try {
    await setup();
    expect(createTestDatabase).not.toHaveBeenCalled();
  } finally {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  }
});
it("remote smoke accepts only fictitious account identifiers", async () => {
  vi.stubEnv("E2E_TEACHER_EMAIL", "fixture@outside.invalid");
  vi.stubGlobal("fetch", async (url: URL) =>
    Response.json(url.pathname === "/health" ? { status: "ok" } : { environment: "demo" }),
  );
  try {
    await expect(verifyPublishedDemo("https://fixture.example")).rejects.toThrow(
      "fictitious smoke accounts",
    );
  } finally {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  }
});
