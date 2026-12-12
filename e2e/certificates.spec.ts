import { expect } from "@playwright/test";
import { sharp } from "../apps/api/test/image-tools.ts";
import { ptBR } from "../apps/web/src/strings/pt-BR.ts";
import { test } from "./fixtures.ts";
import { audit, login, searchFixture } from "./flows/occurrence-case.ts";

const t = ptBR.certificates;
test("secretary registers without a file in three screens, retries once and finds the period/class filters", async ({
  page,
}) => {
  await login(page, "secretary@demo.example", { shared: true });
  const student = await searchFixture(page);
  await page.getByRole("link", { name: ptBR.tiles.certificates, exact: true }).click();
  await page.getByRole("link", { name: t.new, exact: true }).click();
  await expect(page.getByText(ptBR.step(1, 3), { exact: true })).toBeVisible();
  await page.getByLabel(ptBR.occurrences.searchName, { exact: true }).fill(student.fullName);
  await page
    .getByRole("button", { name: `${student.fullName} · ${student.className}`, exact: true })
    .click();
  await page.getByRole("button", { name: t.choose, exact: true }).click();
  await expect(page.getByText(ptBR.step(2, 3), { exact: true })).toBeVisible();
  await page.getByRole("button", { name: t.today, exact: true }).click();
  const today = await page.getByLabel(t.start, { exact: true }).inputValue();
  await expect(page.getByLabel(t.end, { exact: true })).toHaveValue(today);
  await expect(page.getByRole("button", { name: t.today, exact: true })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await page.getByLabel(t.start, { exact: true }).fill("2026-12-31");
  for (const [label, expected] of [
    [t.oneDay, "2027-01-01"],
    [t.twoDays, "2027-01-02"],
    [t.threeDays, "2027-01-03"],
  ] as const) {
    await page.getByRole("button", { name: label, exact: true }).click();
    await expect(page.getByLabel(t.start, { exact: true })).toHaveValue("2026-12-31");
    await expect(page.getByLabel(t.end, { exact: true })).toHaveValue(expected);
    await expect(page.getByRole("button", { name: label, exact: true })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
  }
  await page.getByRole("button", { name: t.today, exact: true }).click();
  await expect(page.getByLabel(t.start, { exact: true })).toHaveValue(today);
  await expect(page.getByLabel(t.end, { exact: true })).toHaveValue(today);
  await page.getByRole("button", { name: "Outro período", exact: true }).click();
  await expect(page.getByLabel(t.start, { exact: true })).toBeFocused();
  await page.getByLabel(t.start, { exact: true }).fill("2026-12-31");
  await page.getByLabel(t.end, { exact: true }).fill("2027-01-09");
  await expect(page.getByRole("button", { name: "Outro período", exact: true })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(
    page.getByText(
      "Anexos estão desativados. A direção pode habilitar em Atestados → Uso de anexos.",
      { exact: true },
    ),
  ).toBeVisible();
  await expect(page.getByText(t.notesHelp, { exact: true })).toBeVisible();
  await page
    .getByLabel(t.notes, { exact: true })
    .fill("Entrega fictícia conferida pela secretaria.");
  await audit(page);
  await page.getByRole("button", { name: t.choose, exact: true }).click();
  await expect(page.getByText(ptBR.step(3, 3), { exact: true })).toBeVisible();
  await page.getByRole("button", { name: t.back, exact: true }).click();
  await expect(page.getByLabel(t.start, { exact: true })).toHaveValue("2026-12-31");
  await expect(page.getByLabel(t.end, { exact: true })).toHaveValue("2027-01-09");
  await expect(page.getByRole("button", { name: "Outro período", exact: true })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await page.getByRole("button", { name: t.choose, exact: true }).click();
  await expect(page.getByLabel(t.file, { exact: true })).toHaveCount(0);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.evaluate(() => {
    document.documentElement.style.fontSize = "200%";
  });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.screenshot({ path: "test-results/certificate-review-mobile.png", fullPage: true });
  let lost = false;
  await page.route("**/api/certificates", async (route) => {
    if (!lost) {
      lost = true;
      expect((await route.fetch()).status()).toBe(201);
      await route.abort();
    } else await route.continue();
  });
  await page.getByRole("button", { name: t.save, exact: true }).click();
  await expect(page.getByText(ptBR.errors.NETWORK, { exact: true })).toBeVisible();
  await page.getByRole("button", { name: t.save, exact: true }).click();
  await expect(page.getByText(t.saved, { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: t.download, exact: true })).toHaveCount(0);
  await audit(page);
  await page.getByRole("link", { name: t.list, exact: true }).click();
  await page.getByText(t.filter, { exact: true }).click();
  await page.getByLabel(t.classFilter, { exact: true }).selectOption(student.classId ?? "");
  await page.getByLabel(t.from, { exact: true }).fill("2026-12-31");
  await page.getByLabel(t.to, { exact: true }).fill("2027-01-09");
  await expect(page.getByRole("listitem").filter({ hasText: student.fullName })).toHaveCount(1);
  await audit(page);
});
test("direction enables attachments and coordination compresses, rotates, downloads and logically deletes a photo", async ({
  page,
  browser,
}) => {
  await login(page, "direction@demo.example");
  await page.goto("/atestados");
  await page.getByText(t.settings, { exact: true }).click();
  await page.getByLabel(t.enable, { exact: true }).check();
  await page.getByRole("button", { name: t.saveSettings, exact: true }).click();
  await expect(page.getByText(t.settingsSaved, { exact: true })).toBeVisible();
  await audit(page);
  await page.getByRole("button", { name: ptBR.logout, exact: true }).click();
  await expect(page.getByRole("heading", { name: ptBR.loginTitle, exact: true })).toBeVisible();
  await login(page, "coordination@demo.example");
  const student = await searchFixture(page);
  await page.goto("/atestados/novo");
  await expect(page.getByText(ptBR.step(1, 4), { exact: true })).toBeVisible();
  await page.getByLabel(ptBR.occurrences.searchName, { exact: true }).fill(student.fullName);
  await page
    .getByRole("button", { name: `${student.fullName} · ${student.className}`, exact: true })
    .click();
  await page.getByRole("button", { name: t.choose, exact: true }).click();
  await page.getByRole("button", { name: t.twoDays, exact: true }).click();
  await page.getByRole("button", { name: t.choose, exact: true }).click();
  await expect(page.getByText(ptBR.step(3, 4), { exact: true })).toBeVisible();
  await expect(page.getByText(t.warning, { exact: true })).toBeVisible();
  const image = await sharp({
    create: { width: 2200, height: 1200, channels: 3, background: "white" },
  })
    .png()
    .toBuffer();
  await page
    .getByLabel(t.file, { exact: true })
    .setInputFiles({ name: "fixture.png", mimeType: "image/png", buffer: image });
  await expect(page.getByRole("img", { name: t.preview, exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: t.rotate, exact: true })).toBeEnabled();
  await page.getByRole("button", { name: t.rotate, exact: true }).click();
  await expect(page.getByRole("button", { name: t.choose, exact: true })).toBeEnabled();
  await expect(page.getByRole("img", { name: t.preview, exact: true })).toHaveJSProperty(
    "complete",
    true,
  );
  const dimensions = await page
    .getByRole("img", { name: t.preview, exact: true })
    .evaluate((image) => ({
      width: (image as HTMLImageElement).naturalWidth,
      height: (image as HTMLImageElement).naturalHeight,
    }));
  expect(dimensions.height).toBeGreaterThan(dimensions.width);
  expect(dimensions.height).toBeLessThanOrEqual(1600);
  await audit(page);
  await page.getByRole("button", { name: t.choose, exact: true }).click();
  await page.getByRole("button", { name: t.save, exact: true }).click();
  await expect(page.getByText(t.saved, { exact: true })).toBeVisible();
  const id = page.url().split("/").pop(),
    uri = `/api/certificates/${id}/file`;
  const anonymous = await browser.newContext();
  const response = await anonymous.request.get(uri);
  expect(response.status()).toBe(401);
  await anonymous.close();
  const file = await page.request.get(uri);
  expect(file.status()).toBe(200);
  expect(file.headers()["x-content-type-options"]).toBe("nosniff");
  expect((await sharp(await file.body()).metadata()).exif).toBeUndefined();
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: t.download, exact: true }).click();
  expect((await download).suggestedFilename()).toBe(`anexo-${id}.jpg`);
  await page.getByRole("button", { name: t.delete, exact: true }).click();
  await page.getByRole("dialog").getByRole("button", { name: t.delete, exact: true }).click();
  await expect(page.getByRole("heading", { name: t.title, exact: true })).toBeVisible();
  expect((await page.request.get(uri)).status()).toBe(404);
  // Reset only the feature flag through an authenticated direction session.
  const direction = await (
    await page.request.post("/api/auth/login", {
      headers: { "x-csrf-token": "login" },
      data: { email: "direction@demo.example", password: "Demo-escola-2026!" },
    })
  ).json();
  expect(
    (
      await page.request.post("/api/certificates/settings", {
        headers: { "x-csrf-token": direction.csrfToken },
        data: { attachmentEnabled: false },
      })
    ).status(),
  ).toBe(200);
});
test("teacher cannot open certificate lists or registration", async ({ page }) => {
  await login(page);
  await page.goto("/atestados");
  await expect(page.getByRole("heading", { name: ptBR.noPermission, exact: true })).toBeVisible();
  await page.goto("/atestados/novo");
  await expect(page.getByRole("heading", { name: ptBR.noPermission, exact: true })).toBeVisible();
});
