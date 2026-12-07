import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { ptBR } from "../apps/web/src/strings/pt-BR.ts";

test("serves the accessible home and public API on the same origin", async ({ page, request }) => {
  await page.goto("/");
  await expect(page).toHaveTitle(ptBR.appName);
  await expect(page.getByRole("heading", { level: 1, name: ptBR.appName })).toBeVisible();
  await expect(page.getByText(ptBR.demoNotice)).toBeVisible();
  await page.keyboard.press("Tab");
  await expect(page.getByRole("link", { name: ptBR.home })).toBeFocused();
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations.filter((v) => v.impact === "critical" || v.impact === "serious")).toEqual([]);

  const health = await request.get("/health");
  expect(health.ok()).toBe(true);
  expect(await health.json()).toEqual({ status: "ok" });
  const missing = await request.get("/api/missing");
  expect(missing.status()).toBe(401);
  expect(await missing.json()).toMatchObject({ code: "UNAUTHENTICATED" });
});
