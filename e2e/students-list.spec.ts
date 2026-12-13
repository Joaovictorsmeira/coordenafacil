import { randomUUID } from "node:crypto";
import { expect } from "@playwright/test";
import { schoolDay } from "../apps/web/src/lib/school-time.ts";
import { ptBR } from "../apps/web/src/strings/pt-BR.ts";
import { test } from "./fixtures.ts";
import { audit, login } from "./flows/occurrence-case.ts";

const t = ptBR.students;
test("student list finds all pages, filters current class and keeps filters when editing", async ({
  page,
}) => {
  test.setTimeout(120000);
  await login(page, "secretary@demo.example");
  const lookup = await (await page.request.get("/api/students/lookup")).json();
  const session = await (await page.request.get("/api/auth/me")).json();
  const marker = randomUUID().slice(0, 8),
    schoolClass = lookup.classes[0];
  let firstId = "";
  for (let i = 0; i < 12; i++) {
    const response = await page.request.post("/api/students", {
      headers: { "x-csrf-token": session.csrfToken },
      data: {
        fullName: `${lookup.students[0].fullName} Árvore ${marker} ${String(i).padStart(2, "0")}`,
        classId: schoolClass.id,
        startDate: schoolDay(new Date(), "America/Sao_Paulo"),
      },
    });
    expect(response.status()).toBe(201);
    if (i === 0) firstId = (await response.json()).id;
  }
  expect(
    (
      await page.request.post(`/api/students/${firstId}/active`, {
        headers: { "x-csrf-token": session.csrfToken },
        data: { active: false },
      })
    ).status(),
  ).toBe(200);
  const urls: string[] = [];
  page.on("request", (request) => urls.push(request.url()));
  await page.goto("/alunos");
  await expect(page.getByRole("link", { name: t.editStudent, exact: true })).toHaveCount(10);
  const query = `arvore ${marker}`;
  await page.getByLabel(t.search, { exact: true }).fill(query);
  await page.getByLabel(t.classFilter, { exact: true }).selectOption(schoolClass.id);
  await expect(page.getByText(t.resultCount(12, 10), { exact: true })).toBeVisible();
  await expect(page.getByRole("link", { name: t.editStudent, exact: true })).toHaveCount(10);
  await page
    .getByRole("navigation", { name: t.pagination, exact: true })
    .first()
    .getByRole("button", { name: ptBR.occurrences.more, exact: true })
    .click();
  await expect(page.getByText(t.pageOf(2, 2), { exact: true }).first()).toBeVisible();
  await expect(page.getByRole("heading", { name: t.results, exact: true })).toBeFocused();
  await expect(page.getByRole("link", { name: t.editStudent, exact: true })).toHaveCount(2);
  await audit(page);
  const row = page.getByRole("listitem").first();
  const name = (await row.getByRole("heading").textContent())?.trim() ?? "";
  await row.getByRole("link", { name: t.editStudent, exact: true }).click();
  await expect(page.getByLabel(t.fullName, { exact: true })).toHaveValue(name);
  const changedName = `${name} Editado`;
  await page.getByLabel(t.fullName, { exact: true }).fill(changedName);
  await page.getByRole("button", { name: t.save, exact: true }).click();
  await expect(page.getByText(t.saved, { exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: changedName, exact: true })).toBeVisible();
  await page.getByRole("link", { name: t.back, exact: true }).click();
  await expect(page.getByLabel(t.search, { exact: true })).toHaveValue(query);
  await expect(page.getByLabel(t.classFilter, { exact: true })).toHaveValue(schoolClass.id);
  await expect(page.getByText(t.pageOf(2, 2), { exact: true }).first()).toBeVisible();
  await page.getByLabel(t.statusFilter, { exact: true }).selectOption("inactive");
  await expect(page.getByText(t.resultCount(1, 10), { exact: true })).toBeVisible();
  await expect(page.getByText(t.pageOf(1, 1), { exact: true }).first()).toBeVisible();
  await expect(page.getByRole("link", { name: t.editStudent, exact: true })).toHaveCount(1);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.evaluate(() => {
    document.documentElement.style.fontSize = "200%";
  });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.screenshot({ path: "test-results/students-list-mobile.png", fullPage: true });
  expect(urls.every((url) => !url.includes(marker))).toBe(true);
  await page.getByRole("button", { name: ptBR.logout, exact: true }).click();
  await expect(page.getByRole("heading", { name: ptBR.loginTitle, exact: true })).toBeVisible();
  await page.getByLabel(ptBR.email, { exact: true }).fill("coordination@demo.example");
  await page.getByLabel(ptBR.password, { exact: true }).fill("Demo-escola-2026!");
  await page.getByRole("button", { name: ptBR.enter, exact: true }).click();
  await page.getByRole("link", { name: ptBR.tiles.students, exact: true }).click();
  await expect(page.getByLabel(t.search, { exact: true })).toHaveValue("");
  await expect(page.getByLabel(t.classFilter, { exact: true })).toHaveValue("");
  await expect(page.getByLabel(t.statusFilter, { exact: true })).toHaveValue("all");
});
test("student list can retry a failed query and clearly shows empty results", async ({ page }) => {
  await login(page, "secretary@demo.example");
  let unavailable = true;
  await page.route("**/api/students/list", async (route) => {
    if (unavailable)
      await route.fulfill({
        status: 503,
        contentType: "application/json",
        body: JSON.stringify({ code: "INTERNAL_ERROR" }),
      });
    else await route.continue();
  });
  await page.goto("/alunos");
  await expect(page.getByText(ptBR.errors.INTERNAL_ERROR, { exact: true })).toBeVisible();
  unavailable = false;
  await page.getByRole("button", { name: ptBR.retry, exact: true }).click();
  await expect(page.getByRole("link", { name: t.editStudent, exact: true })).toHaveCount(10);
  await page.getByLabel(t.search, { exact: true }).fill(randomUUID());
  await expect(page.getByText(t.empty, { exact: true })).toBeVisible();
  await expect(
    page.getByRole("button", { name: ptBR.occurrences.more, exact: true }).first(),
  ).toBeDisabled();
  await page.getByRole("button", { name: t.clearFilters, exact: true }).click();
  await expect(page.getByRole("link", { name: t.editStudent, exact: true })).toHaveCount(10);
  await audit(page);
});
