import { randomUUID } from "node:crypto";
import { expect } from "@playwright/test";
import { ptBR } from "../apps/web/src/strings/pt-BR.ts";
import { dashboardListSchema, dashboardSchema } from "../packages/shared/src/dashboard.ts";
import { test } from "./fixtures.ts";
import { audit, login, searchFixture } from "./flows/occurrence-case.ts";

const t = ptBR.dashboard;
test("coordination opens counters and paginated lists with keyboard and a readable mobile dashboard", async ({
  page,
}) => {
  await login(page, "coordination@demo.example");
  await page.getByRole("link", { name: t.title, exact: true }).click();
  await expect(page.locator(".dashboard-counter")).toHaveCount(7);
  await expect(page.getByText(t.settings, { exact: true })).toHaveCount(0);
  const summary = dashboardSchema.parse(await (await page.request.get("/api/dashboard")).json());
  const count = summary.counters.find((c) => c.kind === "open")?.count;
  expect(count).toBeGreaterThan(0);
  await expect(page.locator('a[href="/painel/open"] strong')).toHaveText(String(count));
  await audit(page);
  await page.screenshot({ path: "test-results/dashboard-desktop.png", fullPage: true });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.evaluate(() => {
    document.documentElement.style.fontSize = "200%";
  });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.screenshot({ path: "test-results/dashboard-mobile-200.png", fullPage: true });
  const link = page.locator('a[href="/painel/open"]');
  await link.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("heading", { name: t.open, exact: true })).toBeVisible();
  await expect(page.getByText(t.total(count ?? 0), { exact: true })).toBeVisible();
  const list = dashboardListSchema.parse(
    await (await page.request.get("/api/dashboard/list?kind=open")).json(),
  );
  await expect(page.locator(".timeline-list > li")).toHaveCount(list.items.length);
  await audit(page);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  if (list.hasMore) {
    await page.getByRole("button", { name: ptBR.occurrences.more, exact: true }).click();
    await expect(
      page.getByText(ptBR.students.pageOf(2, Math.ceil(list.total / 20)), { exact: true }),
    ).toBeVisible();
    await page.getByRole("button", { name: ptBR.occurrences.previous, exact: true }).click();
    await expect(
      page.getByText(ptBR.students.pageOf(1, Math.ceil(list.total / 20)), { exact: true }),
    ).toBeVisible();
  }
});

test("direction adjusts alert limits and SIGE appears only when enabled", async ({ page }) => {
  await login(page, "direction@demo.example");
  await page.goto("/painel");
  await page.getByText(t.settings, { exact: true }).click();
  await page.getByLabel(t.repeatThreshold, { exact: true }).fill("4");
  await page.getByLabel(t.overdueDays, { exact: true }).fill("9");
  await page.getByRole("button", { name: t.save, exact: true }).click();
  await expect(page.locator('a[href="/painel/repeated"]')).toContainText(t.repeated(4));
  await expect(page.locator('a[href="/painel/overdue"]')).toContainText(t.overdue(9));
  await page.reload();
  await page.getByText(t.settings, { exact: true }).click();
  await expect(page.getByLabel(t.repeatThreshold, { exact: true })).toHaveValue("4");
  await expect(page.getByLabel(t.overdueDays, { exact: true })).toHaveValue("9");
  await audit(page);
  await page.getByLabel(t.repeatThreshold, { exact: true }).fill("3");
  await page.getByLabel(t.overdueDays, { exact: true }).fill("7");
  await page.getByRole("button", { name: t.save, exact: true }).click();
  await expect(page.locator('a[href="/painel/repeated"]')).toContainText(t.repeated(3));
  const session = await (await page.request.get("/api/auth/me")).json();
  expect(
    (
      await page.request.post("/api/occurrences/settings", {
        headers: { "x-csrf-token": session.csrfToken },
        data: { sigeEnabled: true },
      })
    ).status(),
  ).toBe(200);
  await page.reload();
  await expect(page.locator('a[href="/painel/sige"]')).toContainText(t.sige);
  await page.locator('a[href="/painel/sige"]').click();
  await expect(page.getByRole("heading", { name: t.sige, exact: true })).toBeVisible();
  expect(
    (
      await page.request.post("/api/occurrences/settings", {
        headers: { "x-csrf-token": session.csrfToken },
        data: { sigeEnabled: false },
      })
    ).status(),
  ).toBe(200);
  await page.goto("/painel");
  await expect(page.locator(".dashboard-counter")).toHaveCount(7);
  await expect(page.locator('a[href="/painel/sige"]')).toHaveCount(0);
});

test("student history mixes occurrences and certificates and opens each private record", async ({
  page,
}) => {
  await login(page, "coordination@demo.example");
  const student = await searchFixture(page);
  const session = await (await page.request.get("/api/auth/me")).json(),
    headers = { "x-csrf-token": session.csrfToken };
  const options = await (await page.request.get("/api/occurrences/options")).json();
  const occurrence = await page.request.post("/api/occurrences", {
    headers,
    data: {
      studentId: student.id,
      typeId: options.types[0].id,
      occurredAt: "2026-01-01T12:00:00Z",
      description: "Registro fictício para o histórico.",
    },
  });
  expect(occurrence.status()).toBe(201);
  const occurrenceId = (await occurrence.json()).id;
  const certificateId = randomUUID();
  expect(
    (
      await page.request.post("/api/certificates", {
        headers,
        data: {
          id: certificateId,
          studentId: student.id,
          startDate: "2026-01-01",
          endDate: "2026-01-02",
        },
      })
    ).status(),
  ).toBe(201);
  await page.goto(`/alunos/${student.id}/historico`);
  await expect(
    page.getByRole("heading", { name: ptBR.occurrences.history, exact: true }),
  ).toBeVisible();
  await expect(page.locator(`a[href="/atestados/${certificateId}"]`)).toBeVisible();
  await audit(page);
  await page.locator(`a[href="/atestados/${certificateId}"]`).click();
  await expect(page).toHaveURL(new RegExp(`/atestados/${certificateId}$`));
  await page.goto(`/alunos/${student.id}/historico`);
  // This pupil can have enough older records for a second page.
  while (await page.getByRole("button", { name: ptBR.occurrences.more, exact: true }).isEnabled()) {
    if (await page.locator(`a[href="/ocorrencias/${occurrenceId}"]`).count()) break;
    await page.getByRole("button", { name: ptBR.occurrences.more, exact: true }).click();
    await expect(page.getByRole("heading", { name: student.fullName, exact: true })).toBeVisible();
  }
  await page.locator(`a[href="/ocorrencias/${occurrenceId}"]`).click();
  await expect(page).toHaveURL(new RegExp(`/ocorrencias/${occurrenceId}$`));
});

for (const role of ["teacher1", "secretary"])
  test(`${role} cannot open dashboard or unified history`, async ({ page }) => {
    await login(page, `${role}@demo.example`);
    await expect(page.getByRole("link", { name: t.title, exact: true })).toHaveCount(0);
    await page.goto("/painel");
    await expect(page.getByRole("heading", { name: ptBR.noPermission, exact: true })).toBeVisible();
    expect((await page.request.get("/api/dashboard")).status()).toBe(403);
    await page.goto(`/alunos/${randomUUID()}/historico`);
    await expect(page.getByRole("heading", { name: ptBR.noPermission, exact: true })).toBeVisible();
    await audit(page);
  });
