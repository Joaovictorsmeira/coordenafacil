import { expect, type Page } from "@playwright/test";
import { ptBR } from "../apps/web/src/strings/pt-BR.ts";
import { dashboardListSchema, statisticsSchema } from "../packages/shared/src/dashboard.ts";
import { test } from "./fixtures.ts";
import { audit, login } from "./flows/occurrence-case.ts";

async function capture(page: Page, name: string) {
  await page.locator("main h1").evaluate((heading) => {
    heading.tabIndex = -1;
    heading.focus({ preventScroll: true });
  });
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({ path: `test-results/${name}.png`, fullPage: true });
}

test("school pages separate help, navigation and privacy and stay readable on a small enlarged screen", async ({
  page,
}) => {
  await login(page, "direction@demo.example");
  await expect(page.locator("main .context-help")).toHaveCount(0);
  await expect(page.locator(".demo-notice")).toHaveCount(0);
  await expect(
    page.getByRole("contentinfo").getByRole("link", { name: ptBR.operations.privacy, exact: true }),
  ).toBeVisible();
  await capture(page, "ux-home-desktop");
  await page.setViewportSize({ width: 390, height: 844 });
  for (let i = 0; i < 4; i++)
    await page.getByRole("button", { name: ptBR.largerLabel, exact: true }).click();
  for (const path of ["/", "/alunos", "/turmas", "/documentos", "/atestados", "/administracao"]) {
    await page.goto(path);
    await expect(page.locator("main h1")).toBeVisible();
    await expect(page.locator("html")).toHaveCSS("font-size", "36px");
    if (path === "/alunos" || path === "/turmas")
      await expect(page.locator(".school-list > li").first()).toBeVisible();
    if (path === "/documentos") await expect(page.locator(".document-list")).toHaveCount(1);
    if (path === "/atestados") await expect(page.locator(".certificate-list")).toHaveCount(1);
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
  await expect(page.locator(".tiles > a")).toHaveCount(5);
  await capture(page, "ux-home-mobile-200");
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
  await expect(page.locator("main p[role='status']")).toContainText("01/08/2026");
  await expect(page.getByText(ptBR.statistics.certificateHelp, { exact: true })).toBeVisible();
  await expect(
    page.getByRole("region", { name: ptBR.statistics.types, exact: true }),
  ).toContainText("Atraso");
  await audit(page);
  await capture(page, "ux-statistics-desktop");
  await page.setViewportSize({ width: 390, height: 844 });
  for (let i = 0; i < 4; i++)
    await page.getByRole("button", { name: ptBR.largerLabel, exact: true }).click();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await audit(page);
  await capture(page, "ux-statistics-mobile-200");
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

test("a case separates its summary, follow-up form and history with a clear return explanation", async ({
  page,
}) => {
  await login(page, "coordination@demo.example");
  const list = dashboardListSchema.parse(
    await (await page.request.get("/api/dashboard/list?kind=open")).json(),
  );
  const item = list.items[0];
  if (!item) throw new Error("Missing fictitious case");
  await page.goto(`/ocorrencias/${item.id}`);
  await expect(
    page.getByRole("heading", { name: ptBR.occurrences.detail, exact: true }),
  ).toBeVisible();
  await expect(page.getByLabel(ptBR.occurrences.note, { exact: true })).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: ptBR.occurrences.delete, exact: true }),
  ).toBeHidden();
  await capture(page, "ux-case-summary-desktop");
  await page.getByRole("link", { name: ptBR.occurrences.followUp, exact: true }).click();
  await expect(page.getByText(ptBR.occurrences.returnHelp, { exact: true })).toBeVisible();
  await expect(page.getByLabel(ptBR.occurrences.note, { exact: true })).toBeVisible();
  await audit(page);
  await capture(page, "ux-follow-up-desktop");
  await page.setViewportSize({ width: 390, height: 844 });
  for (let i = 0; i < 4; i++)
    await page.getByRole("button", { name: ptBR.largerLabel, exact: true }).click();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await audit(page);
  await capture(page, "ux-follow-up-mobile-200");
  await page.getByRole("link", { name: ptBR.occurrences.caseHistory, exact: true }).click();
  await expect(
    page.getByRole("heading", { name: ptBR.occurrences.timeline, exact: true }),
  ).toBeVisible();
  await expect(page.getByLabel(ptBR.occurrences.note, { exact: true })).toHaveCount(0);
  await audit(page);
});
