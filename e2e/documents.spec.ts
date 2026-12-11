import { expect } from "@playwright/test";
import { ptBR } from "../apps/web/src/strings/pt-BR.ts";
import { test } from "./fixtures.ts";
import { audit, login, searchFixture } from "./flows/occurrence-case.ts";

const t = ptBR.documents;
test("secretariat issues an enrollment declaration in three screens, downloads and publicly verifies it", async ({
  page,
  browser,
}) => {
  await login(page, "secretary@demo.example");
  const student = await searchFixture(page);
  await page.getByRole("link", { name: ptBR.tiles.documents, exact: true }).click();
  await page.getByRole("link", { name: t.new, exact: true }).click();
  await expect(page.getByText(ptBR.step(1, 3), { exact: true })).toBeVisible();
  await expect(
    page.getByRole("button", { name: t.kinds.occurrence_report, exact: true }),
  ).toHaveCount(0);
  await audit(page);
  await page.getByRole("button", { name: t.next, exact: true }).click();
  await expect(page.getByText(ptBR.step(2, 3), { exact: true })).toBeVisible();
  await page.getByLabel(ptBR.occurrences.searchName, { exact: true }).fill(student.fullName);
  await page
    .getByRole("button", { name: `${student.fullName} · ${student.className}`, exact: true })
    .click();
  const previewResponse = page.waitForResponse(
    (response) => response.url().endsWith("/api/documents/preview") && response.status() === 200,
  );
  await page.getByRole("button", { name: t.seePreview, exact: true }).click();
  const preview = await (await previewResponse).json();
  await expect(page.getByText(ptBR.step(3, 3), { exact: true })).toBeVisible();
  await expect(page.locator(".document-body")).toContainText(student.fullName);
  await audit(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.evaluate(() => {
    document.documentElement.style.fontSize = "200%";
  });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.screenshot({ path: "test-results/document-preview-mobile.png", fullPage: true });
  // Simulate a saved request whose response is lost. Retrying must produce one document.
  let lost = false;
  await page.route("**/api/documents/issue", async (route) => {
    if (!lost) {
      lost = true;
      const response = await route.fetch();
      expect(response.status()).toBe(201);
      await route.abort();
    } else await route.continue();
  });
  await page.getByRole("button", { name: t.generate, exact: true }).click();
  await expect(page.getByText(ptBR.errors.NETWORK, { exact: true })).toBeVisible();
  await page.getByRole("button", { name: t.generate, exact: true }).click();
  await expect(page.getByRole("heading", { name: t.saved, exact: true })).toBeVisible();
  const downloaded = page.waitForEvent("download");
  await page.getByRole("button", { name: t.download, exact: true }).click();
  expect((await downloaded).suggestedFilename()).toMatch(/^documento-[0-9a-f-]+\.pdf$/);
  const publicContext = await browser.newContext();
  const publicPage = await publicContext.newPage();
  await publicPage.goto(new URL(preview.snapshot.verificationUrl).pathname);
  await expect(publicPage.getByRole("heading", { name: t.verifyTitle, exact: true })).toBeVisible();
  await expect(publicPage.getByText(t.valid, { exact: true })).toBeVisible();
  await expect(publicPage.locator("main")).not.toContainText(student.fullName);
  await audit(publicPage);
  await publicPage.goto(`/verify/${"f".repeat(32)}`);
  await expect(publicPage.getByText(t.missing, { exact: true })).toBeVisible();
  await publicContext.close();
});

test("coordination issues a provisional Ata from an occurrence, reprints and revokes it", async ({
  page,
}) => {
  await login(page, "coordination@demo.example");
  const data = await (await page.request.get("/api/occurrences")).json();
  const occurrence = data.items[0];
  await page.goto(`/ocorrencias/${occurrence.id}`);
  await page.getByRole("link", { name: t.reportShortcut, exact: true }).click();
  await expect(page.getByText(ptBR.step(2, 3), { exact: true })).toBeVisible();
  await expect(page.getByText(t.provisional, { exact: true })).toBeVisible();
  await page
    .getByLabel(t.additionalText, { exact: true })
    .fill("Orientação fictícia à família e acompanhamento pela coordenação.");
  const response = page.waitForResponse(
    (r) => r.url().endsWith("/api/documents/preview") && r.status() === 200,
  );
  await page.getByRole("button", { name: t.seePreview, exact: true }).click();
  const preview = await (await response).json();
  await expect(page.getByText(ptBR.step(3, 3), { exact: true })).toBeVisible();
  await expect(page.locator(".document-body")).toContainText(occurrence.description);
  const issueResponse = page.waitForResponse(
    (r) => r.url().endsWith("/api/documents/issue") && r.status() === 201,
  );
  await page.getByRole("button", { name: t.generate, exact: true }).click();
  const issued = await (await issueResponse).json();
  await page.getByRole("link", { name: t.list, exact: true }).first().click();
  const row = page
    .getByRole("listitem")
    .filter({ hasText: occurrence.studentName })
    .filter({ hasText: t.kinds.occurrence_report })
    .first();
  const download = page.waitForEvent("download");
  await row.getByRole("button", { name: t.reprint, exact: true }).click();
  expect((await download).suggestedFilename()).toBe(`documento-${issued.id}.pdf`);
  await row.getByRole("button", { name: t.revoke, exact: true }).click();
  await page.getByRole("dialog").getByRole("button", { name: t.revoke, exact: true }).click();
  await expect(row.getByText(t.revoked, { exact: true })).toBeVisible();
  await expect(row.getByRole("button", { name: t.reprint, exact: true })).toHaveCount(0);
  await audit(page);
  await page.goto(`/verify/${preview.snapshot.code}`);
  await expect(page.getByText(t.revoked, { exact: true })).toBeVisible();
  await expect(page.locator("main")).not.toContainText(occurrence.studentName);
});

test("direction adjusts school templates and secretariat fills guardian attendance details", async ({
  page,
}) => {
  await login(page, "direction@demo.example");
  await page.getByRole("link", { name: ptBR.tiles.documents, exact: true }).click();
  await page.getByRole("link", { name: t.settings, exact: true }).click();
  await page.getByLabel(t.schoolName, { exact: true }).fill("Escola Fictícia de Avaliação");
  await page.getByLabel(t.city, { exact: true }).fill("Cidade Fictícia");
  await page.getByLabel(t.directionName, { exact: true }).fill("Direção Fictícia");
  await page.getByText(t.templates, { exact: true }).click();
  await page
    .getByLabel(t.kinds.guardian_attendance_declaration, { exact: true })
    .fill(
      "Declaramos o comparecimento de {{responsavel}}, responsável por {{aluno}}, em {{data_comparecimento}}, das {{inicio}} às {{fim}}. Orientação escolar fictícia.",
    );
  await page.getByRole("button", { name: t.saveSettings, exact: true }).click();
  await expect(page.getByText(t.settingsSaved, { exact: true })).toBeVisible();
  await audit(page);
  await page.getByRole("button", { name: ptBR.logout, exact: true }).click();
  await expect(page.getByRole("heading", { name: ptBR.loginTitle, exact: true })).toBeVisible();
  await login(page, "secretary@demo.example");
  const student = await searchFixture(page);
  await page.goto("/documentos/novo");
  await page
    .getByRole("button", { name: t.kinds.guardian_attendance_declaration, exact: true })
    .click();
  await page.getByRole("button", { name: t.next, exact: true }).click();
  await page.getByLabel(ptBR.occurrences.searchName, { exact: true }).fill(student.fullName);
  await page
    .getByRole("button", { name: `${student.fullName} · ${student.className}`, exact: true })
    .click();
  await page.getByLabel(t.guardianName, { exact: true }).fill("Responsável Fictício");
  await page.getByLabel(t.attendanceDate, { exact: true }).fill("2026-12-08");
  await page.getByLabel(t.startTime, { exact: true }).fill("08:00");
  await page.getByLabel(t.endTime, { exact: true }).fill("09:00");
  await page.getByRole("button", { name: t.seePreview, exact: true }).click();
  await expect(page.locator(".document-body")).toContainText("08:00 às 09:00");
  await expect(page.locator(".document-body")).toContainText("Orientação escolar fictícia.");
  await page.getByRole("button", { name: t.generate, exact: true }).click();
  await expect(page.getByRole("heading", { name: t.saved, exact: true })).toBeVisible();
  await page.goto("/documentos/escola");
  await expect(page.getByRole("heading", { name: ptBR.noPermission, exact: true })).toBeVisible();
});
