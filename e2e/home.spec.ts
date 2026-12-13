import AxeBuilder from "@axe-core/playwright";
import { expect, type Page, type Route } from "@playwright/test";
import { ptBR } from "../apps/web/src/strings/pt-BR.ts";
import { test } from "./fixtures.ts";

async function audit(page: Page) {
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations.filter((v) => v.impact === "critical" || v.impact === "serious")).toEqual([]);
}
async function login(page: Page, email = "teacher1@demo.example", password = "Demo-escola-2026!") {
  await page.goto("/");
  await page.getByLabel(ptBR.email, { exact: true }).fill(email);
  await page.getByLabel(ptBR.password, { exact: true }).fill(password);
  await page.getByRole("button", { name: ptBR.enter, exact: true }).click();
}
async function noHorizontalScroll(page: Page) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
}

test("real login, keyboard navigation and logout", async ({ page, request }) => {
  // Cold Chromium startup and several axe scans share this test's total budget.
  test.setTimeout(60000);
  await page.goto("/");
  await expect(page.getByRole("heading", { name: ptBR.loginTitle })).toBeVisible();
  await expect(page.getByText(ptBR.demoNotice)).toBeVisible();
  await audit(page);
  await page.getByLabel(ptBR.email, { exact: true }).focus();
  await page.keyboard.type("teacher1@demo.example");
  await page.keyboard.press("Tab");
  await expect(page.getByLabel(ptBR.password, { exact: true })).toBeFocused();
  await page.keyboard.type("Demo-escola-2026!");
  await page.keyboard.press("Tab");
  await page.keyboard.press("Tab");
  await expect(page.getByRole("button", { name: ptBR.enter, exact: true })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.getByText(ptBR.roleNames.teacher, { exact: true })).toBeVisible();
  await expect(page.getByRole("link", { name: new RegExp(ptBR.tiles.register) })).toHaveAttribute(
    "href",
    "/ocorrencias/nova",
  );
  await audit(page);
  await page.getByRole("link", { name: ptBR.changePassword, exact: true }).focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("heading", { name: ptBR.changePassword })).toBeVisible();
  await page.getByRole("link", { name: ptBR.home, exact: true }).focus();
  await page.keyboard.press("Enter");
  await expect(page.getByText(ptBR.roleNames.teacher, { exact: true })).toBeVisible();
  await page.getByRole("button", { name: ptBR.logout, exact: true }).focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("heading", { name: ptBR.loginTitle })).toBeVisible();
  expect((await request.get("/api/missing")).status()).toBe(401);
  expect(await (await request.get("/health")).json()).toEqual({ status: "ok" });
});

test("required password change and accessible status pages", async ({ page }) => {
  await login(page, "first-access@demo.example", process.env.E2E_PROVISIONAL_PASSWORD);
  await expect(page.getByRole("heading", { name: ptBR.changeRequired })).toBeVisible();
  await audit(page);
  await page
    .getByLabel(ptBR.currentPassword, { exact: true })
    .fill(process.env.E2E_PROVISIONAL_PASSWORD ?? "");
  await page.getByLabel(ptBR.newPassword, { exact: true }).fill("Nova-senha-ficticia-2026!");
  await page.getByLabel(ptBR.confirmPassword, { exact: true }).fill("Nova-senha-ficticia-2026!");
  await page.getByRole("button", { name: ptBR.savePassword }).click();
  await expect(page.getByText(ptBR.passwordSaved)).toBeVisible();
  await page.goto("/usuarios");
  await expect(page.getByRole("heading", { name: ptBR.noPermission })).toBeVisible();
  await audit(page);
  await page.goto("/nao-existe");
  await expect(page.getByRole("heading", { name: ptBR.notFound })).toBeVisible();
  await audit(page);
});

test("unavailable server displays recovery screen and recovers", async ({ page }) => {
  let available = false;
  await page.route("**/health", async (route) => {
    if (available) await route.continue();
    else await route.abort();
  });
  await page.goto("/");
  await expect(page.getByRole("heading", { name: ptBR.wakingTitle })).toBeVisible();
  await expect(page.getByText(ptBR.waking, { exact: true })).toBeVisible();
  await audit(page);
  available = true;
  await page.getByRole("button", { name: ptBR.retry }).click();
  await expect(page.getByRole("heading", { name: ptBR.loginTitle })).toBeVisible();
});

test("a delayed health response keeps the recovery message visible", async ({ page }) => {
  let release: () => void = () => {};
  const waiting = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route("**/health", async (route) => {
    await waiting;
    await route.continue();
  });
  await page.goto("/");
  await expect(page.getByRole("heading", { name: ptBR.wakingTitle })).toBeVisible();
  await expect(page.getByText(ptBR.waking, { exact: true })).toBeVisible();
  release();
  await expect(page.getByRole("heading", { name: ptBR.loginTitle })).toBeVisible();
});

test("360px, 200 percent text, button sizes and saved preference", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto("/");
  await expect(page.getByRole("heading", { name: ptBR.loginTitle })).toBeVisible();
  for (let i = 0; i < 4; i++) await page.getByRole("button", { name: ptBR.largerLabel }).click();
  await noHorizontalScroll(page);
  for (const button of await page.getByRole("button").all()) {
    const rect = await button.boundingBox();
    if (rect) expect(rect.height).toBeGreaterThanOrEqual(48);
  }
  await page.reload();
  await expect(page.getByRole("heading", { name: ptBR.loginTitle })).toBeVisible();
  expect(await page.evaluate(() => getComputedStyle(document.documentElement).fontSize)).toBe(
    "36px",
  );
  await login(page);
  await noHorizontalScroll(page);
  await page.getByRole("link", { name: ptBR.changePassword, exact: true }).click();
  await noHorizontalScroll(page);
});

test("demo banner follows the public environment response", async ({ page }) => {
  for (const environment of ["production", "development"]) {
    await page.route("**/api/public/config", (route) => route.fulfill({ json: { environment } }));
    await page.goto("/");
    await expect(page.getByRole("heading", { name: ptBR.loginTitle })).toBeVisible();
    await expect(page.getByText(ptBR.demoNotice)).toHaveCount(0);
    await page.unroute("**/api/public/config");
  }
});

test("expired session keeps the form mounted while signing in again", async ({ page }) => {
  let expiresAt = "";
  const expire = async (route: Route) => {
    const response = await route.fetch();
    if (!response.ok()) return route.fulfill({ response });
    const body = await response.json();
    expiresAt ||= new Date(Date.now() + 5000).toISOString();
    body.expiresAt = expiresAt;
    await route.fulfill({ response, json: body });
  };
  // Offline preparation also verifies /me; both responses represent the same expiring session.
  await page.route("**/api/auth/login", expire);
  await page.route("**/api/auth/me", expire);
  await login(page);
  await page.getByRole("link", { name: ptBR.changePassword, exact: true }).click();
  await page.getByLabel(ptBR.newPassword, { exact: true }).fill("Texto-que-deve-continuar-2026!");
  await expect(page.getByText(ptBR.sessionWarning)).toBeVisible();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible({ timeout: 12000 });
  await page.unroute("**/api/auth/login");
  await page.unroute("**/api/auth/me");
  await dialog.getByLabel(ptBR.email, { exact: true }).fill("teacher1@demo.example");
  await dialog.getByLabel(ptBR.password, { exact: true }).fill("Demo-escola-2026!");
  await dialog.getByRole("button", { name: ptBR.enter, exact: true }).click();
  await expect(dialog).not.toBeVisible();
  await expect(page.getByLabel(ptBR.newPassword, { exact: true })).toHaveValue(
    "Texto-que-deve-continuar-2026!",
  );
});

test("PWA caches the shell and leaves API responses out of Cache Storage", async ({
  page,
  request,
}) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: ptBR.loginTitle })).toBeVisible();
  await page.evaluate(() => navigator.serviceWorker.ready);
  const manifest = await request.get("/manifest.webmanifest");
  expect(manifest.ok()).toBe(true);
  expect((await manifest.json()).name).toBe(ptBR.appName);
  const worker = await request.get("/sw.js");
  expect(worker.ok()).toBe(true);
  expect(worker.headers()["cache-control"]).toContain("no-store");
  const cached = await page.evaluate(async () => {
    const names = await caches.keys();
    const urls: string[] = [];
    for (const name of names) {
      for (const req of await (await caches.open(name)).keys())
        urls.push(new URL(req.url).pathname);
    }
    return urls;
  });
  expect(cached.some((path) => path.endsWith("index.html"))).toBe(true);
  expect(cached.some((path) => path.startsWith("/api") || path === "/health")).toBe(false);
});
