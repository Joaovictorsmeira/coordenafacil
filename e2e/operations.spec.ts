import { randomUUID } from "node:crypto";
import { type Download, expect } from "@playwright/test";
import { fictitiousStudent } from "../apps/api/test/fictitious.ts";
import { ptBR } from "../apps/web/src/strings/pt-BR.ts";
import { test } from "./fixtures.ts";
import { audit, login, searchFixture } from "./flows/occurrence-case.ts";

const t = ptBR.operations;
async function bytes(download: Download) {
  const stream = await download.createReadStream();
  const chunks: Buffer[] = [];
  for await (const chunk of stream) chunks.push(Buffer.from(chunk));
  return Buffer.concat(chunks);
}
test("direction exports only the chosen pupil, confirms erasure and sees the audit trail", async ({
  page,
}) => {
  await login(page, "direction@demo.example");
  const session = await (await page.request.get("/api/auth/me")).json(),
    headers = { "x-csrf-token": session.csrfToken };
  const input = fictitiousStudent(),
    created = await page.request.post("/api/students", { headers, data: input });
  expect(created.status()).toBe(201);
  const pupil = await created.json();
  await page.goto(`/alunos/${pupil.id}`);
  await page.getByText(t.export, { exact: true }).click();
  const jsonDownload = page.waitForEvent("download");
  await page.getByRole("button", { name: t.json, exact: true }).click();
  const json = JSON.parse((await bytes(await jsonDownload)).toString("utf8"));
  expect(json.student.id).toBe(pupil.id);
  expect(json.student.fullName).toBe(input.fullName);
  expect(json.student.guardianName).toBe(input.guardianName);
  const pdfDownload = page.waitForEvent("download");
  await page.getByRole("button", { name: t.pdf, exact: true }).click();
  expect((await bytes(await pdfDownload)).subarray(0, 4).toString()).toBe("%PDF");
  await page.setViewportSize({ width: 390, height: 844 });
  await page.evaluate(() => {
    document.documentElement.style.fontSize = "200%";
  });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await audit(page);
  await page.getByRole("button", { name: t.erase, exact: true }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByText(t.eraseHelp, { exact: true })).toBeVisible();
  await audit(page);
  for (const button of await dialog.getByRole("button").all()) {
    const box = await button.boundingBox();
    expect(box).not.toBeNull();
    expect(box?.x).toBeGreaterThanOrEqual(0);
    expect((box?.y ?? 0) + (box?.height ?? 0)).toBeLessThanOrEqual(844);
  }
  await page.screenshot({ path: "test-results/privacy-confirm-mobile.png" });
  await dialog.getByRole("button", { name: t.erase, exact: true }).click();
  await expect(page.getByText(t.erased, { exact: true })).toBeVisible();
  const anonymized = await (
    await page.request.get(`/api/privacy/students/${pupil.id}/export`)
  ).json();
  expect(anonymized.student.fullName).toBe("Aluno anonimizado");
  expect(JSON.stringify(anonymized)).not.toContain(input.guardianName);
  await page.goto("/administracao/auditoria");
  await page.getByText(ptBR.occurrences.filters, { exact: true }).click();
  await page.getByLabel(t.action, { exact: true }).selectOption("student.anonymize");
  await page.getByRole("button", { name: t.apply, exact: true }).click();
  await expect(page.locator(".occurrence-list > li")).toHaveCount(1);
  await expect(
    page
      .locator(".occurrence-list")
      .getByText(ptBR.auditActions["student.anonymize"], { exact: true }),
  ).toBeVisible();
  await audit(page);
});
test("direction configures retention without running it and downloads minimal metrics", async ({
  page,
}) => {
  await login(page, "direction@demo.example");
  await page.getByRole("link", { name: t.title, exact: true }).click();
  await page.getByRole("link", { name: t.retention, exact: true }).click();
  await expect(page.getByLabel(t.enable, { exact: true })).not.toBeChecked();
  await page.getByLabel(t.days, { exact: true }).fill("36500");
  await page.getByLabel(t.enable, { exact: true }).check();
  await page.getByRole("button", { name: t.save, exact: true }).click();
  await expect(page.getByText(t.saved, { exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByLabel(t.enable, { exact: true })).toBeChecked();
  await expect(page.getByLabel(t.days, { exact: true })).toHaveValue("36500");
  await expect(page.getByRole("button", { name: t.run, exact: true })).toBeDisabled();
  await audit(page);
  await page.getByLabel(t.enable, { exact: true }).uncheck();
  await page.getByLabel(t.days, { exact: true }).fill("");
  await page.getByRole("button", { name: t.save, exact: true }).click();
  await expect(page.getByText(t.saved, { exact: true })).toBeVisible();
  await page.goto("/administracao/metricas");
  await expect(page.getByRole("heading", { name: t.metrics, exact: true })).toBeVisible();
  const pending = page.waitForEvent("download");
  await page.getByRole("button", { name: t.csv, exact: true }).click();
  const csv = (await bytes(await pending)).toString("utf8");
  expect(csv.split("\r\n")[0]).toBe("event,role,duration_ms,offline,at");
  expect(csv).not.toContain("student");
  await audit(page);
});
test("a saved teacher flow records duration without pupil, account or report text", async ({
  page,
}) => {
  await login(page, "teacher2@demo.example");
  const pupil = await searchFixture(page);
  await page.getByRole("link", { name: ptBR.tiles.register, exact: true }).click();
  await page.getByLabel(ptBR.occurrences.searchName, { exact: true }).fill(pupil.fullName);
  await page
    .getByRole("button", { name: `${pupil.fullName} · ${pupil.className}`, exact: true })
    .click();
  await page.getByRole("button", { name: ptBR.occurrences.next, exact: true }).click();
  await page
    .getByRole("group", { name: ptBR.occurrences.type, exact: true })
    .getByRole("button")
    .first()
    .click();
  await page
    .getByLabel(ptBR.occurrences.description, { exact: true })
    .fill("Relato fictício privado para testar medição.");
  await page.getByRole("button", { name: ptBR.occurrences.next, exact: true }).click();
  const metric = page.waitForRequest(
    (r) => new URL(r.url()).pathname === "/api/metrics" && r.method() === "POST",
  );
  await page.getByRole("button", { name: ptBR.occurrences.save, exact: true }).click();
  const body = (await metric).postDataJSON();
  expect(Object.keys(body).sort()).toEqual(["durationMs", "event", "offline"]);
  expect(body.event).toBe("occurrence.completed");
  expect(body.durationMs).toBeGreaterThan(0);
  expect(body.offline).toBe(false);
  expect(JSON.stringify(body)).not.toContain(pupil.id);
  await expect(
    page.getByRole("heading", { name: ptBR.occurrences.saved, exact: true }),
  ).toBeVisible();
});
for (const [role, path] of [
  ["teacher1", "/ocorrencias"],
  ["secretary", "/atestados"],
  ["coordination", "/painel"],
  ["direction", "/administracao"],
] as const)
  test(`${role} has contextual help and the privacy notice`, async ({ page }) => {
    await login(page, `${role}@demo.example`);
    await page.goto(path);
    const summary = page.locator(".context-help summary");
    await summary.focus();
    await page.keyboard.press("Enter");
    await expect(page.locator(".context-help ol")).toBeVisible();
    await audit(page);
    if (role !== "direction") {
      await page.goto("/administracao");
      await expect(
        page.getByRole("heading", { name: ptBR.noPermission, exact: true }),
      ).toBeVisible();
      expect((await page.request.get("/api/audit")).status()).toBe(403);
      expect(
        (await page.request.get(`/api/privacy/students/${randomUUID()}/export`)).status(),
      ).toBe(403);
    }
    await page.getByRole("link", { name: t.privacy, exact: true }).click();
    await expect(page.getByText(t.draft, { exact: true })).toBeVisible();
    await audit(page);
  });
