import { expect } from "@playwright/test";
import { ptBR } from "../apps/web/src/strings/pt-BR.ts";
import { statisticsSchema } from "../packages/shared/src/dashboard.ts";
import { test } from "./fixtures.ts";
import { audit, login } from "./flows/occurrence-case.ts";

test("school pages separate help, navigation and privacy and stay readable on a small enlarged screen", async ({
  page,
}) => {
  await login(page, "direction@demo.example");
  await expect(page.locator("main .context-help")).toHaveCount(0);
  await expect(page.locator(".demo-notice")).toHaveCount(0);
  await expect(
    page.getByRole("contentinfo").getByRole("link", { name: ptBR.operations.privacy, exact: true }),
  ).toBeVisible();
  await page.screenshot({ path: "test-results/ux-home-desktop.png", fullPage: true });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.evaluate(() => {
    document.documentElement.style.fontSize = "200%";
  });
  for (const path of ["/", "/alunos", "/turmas", "/documentos", "/atestados", "/administracao"]) {
    await page.goto(path);
    await expect(page.locator("main h1")).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
    await audit(page);
    if (path === "/alunos")
      await expect(
        page.getByRole("link", { name: ptBR.students.list, exact: true }),
      ).toHaveAttribute("aria-current", "page");
  }
  await page.goto("/");
  await page.screenshot({ path: "test-results/ux-home-mobile-200.png", fullPage: true });
  const summary = page.locator(".context-help summary");
  await summary.focus();
  await page.keyboard.press("Enter");
  await expect(page.locator(".context-help ol")).toBeVisible();
  const footer = page.getByRole("contentinfo");
  const bounds = await footer.boundingBox(),
    main = await page.getByRole("main").boundingBox();
  expect(bounds?.y).toBeGreaterThanOrEqual((main?.y ?? 0) + (main?.height ?? 0));
});
test("coordination consults aggregate statistics by period with clear weekday meaning", async ({
  page,
}) => {
  await login(page, "coordination@demo.example");
  await page.getByRole("link", { name: ptBR.statistics.title, exact: true }).click();
  await expect(
    page.getByRole("heading", { name: ptBR.statistics.title, exact: true }),
  ).toBeVisible();
  const response = statisticsSchema.parse(
    await (await page.request.get("/api/dashboard/statistics")).json(),
  );
  await expect(page.getByLabel(ptBR.statistics.from, { exact: true })).toHaveValue(response.from);
  await page.getByLabel(ptBR.statistics.from, { exact: true }).fill("2026-08-01");
  await page.getByLabel(ptBR.statistics.to, { exact: true }).fill("2026-08-31");
  await page.getByRole("button", { name: ptBR.statistics.apply, exact: true }).click();
  await expect(page.getByRole("status")).toContainText("01/08/2026");
  await expect(page.getByText(ptBR.statistics.certificateHelp, { exact: true })).toBeVisible();
  await expect(
    page.getByRole("region", { name: ptBR.statistics.types, exact: true }),
  ).toContainText("Atraso");
  await audit(page);
  await page.screenshot({ path: "test-results/ux-statistics-desktop.png", fullPage: true });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.evaluate(() => {
    document.documentElement.style.fontSize = "200%";
  });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await audit(page);
  await page.screenshot({ path: "test-results/ux-statistics-mobile-200.png", fullPage: true });
  await page.getByLabel(ptBR.statistics.to, { exact: true }).fill("2026-07-01");
  await page.getByRole("button", { name: ptBR.statistics.apply, exact: true }).click();
  await expect(page.getByRole("alert")).toContainText(ptBR.statistics.invalidPeriod);
});
test("teachers open their pending reviews from notices and have no access to school statistics", async ({
  page,
}) => {
  await login(page, "teacher1@demo.example");
  await page.getByRole("link", { name: ptBR.notices.title, exact: true }).click();
  await expect(page.getByRole("heading", { name: ptBR.notices.title, exact: true })).toBeVisible();
  const response = await page.request.get("/api/notices");
  expect(response.status()).toBe(200);
  const result = await response.json();
  expect(result.counts.every((row: { kind: string }) => row.kind === "reviews")).toBe(true);
  if (result.reviews.items.length) {
    await page.getByRole("link", { name: ptBR.duplicates.openReview, exact: true }).first().click();
    await expect(
      page.getByRole("heading", { name: ptBR.occurrences.detail, exact: true }),
    ).toBeVisible();
    await expect(
      page.getByRole("link", { name: ptBR.occurrences.followUpTab, exact: true }),
    ).toHaveCount(0);
  } else await expect(page.getByText(ptBR.notices.empty, { exact: true })).toBeVisible();
  await audit(page);
  await page.goto("/painel/estatisticas");
  await expect(page.getByRole("heading", { name: ptBR.noPermission, exact: true })).toBeVisible();
  expect((await page.request.get("/api/dashboard/statistics")).status()).toBe(403);
});
