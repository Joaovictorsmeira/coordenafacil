import { randomUUID } from "node:crypto";
import { expect } from "@playwright/test";
import { ptBR } from "../apps/web/src/strings/pt-BR.ts";
import { test } from "./fixtures.ts";
import { audit, login } from "./flows/occurrence-case.ts";

const t = ptBR.students;
test("secretary manages an unused class and downloads a CSV header template", async ({ page }) => {
  test.setTimeout(60000);
  await login(page, "secretary@demo.example");
  await page.goto("/turmas");
  const name = `Turma Fictícia ${randomUUID().slice(0, 8)}`;
  await page.getByRole("button", { name: t.newClass, exact: true }).click();
  await page.getByLabel(t.className, { exact: true }).fill(name);
  await page.getByRole("button", { name: t.save, exact: true }).click();
  const item = page
    .getByRole("listitem")
    .filter({ has: page.getByRole("heading", { name: new RegExp(name) }) });
  await expect(item).toBeVisible();
  await item.getByRole("button", { name: t.editClass, exact: true }).click();
  await page.getByLabel(t.className, { exact: true }).fill(`${name} B`);
  await page.getByRole("button", { name: t.save, exact: true }).click();
  await expect(page.getByRole("heading", { name: new RegExp(`${name} B`) })).toBeVisible();
  await audit(page);
  await item.getByRole("button", { name: t.deleteClass, exact: true }).click();
  await page.getByRole("button", { name: t.confirmDeleteClass, exact: true }).click();
  await expect(page.getByText(t.classDeleted, { exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: new RegExp(name) })).toHaveCount(0);
  const model = await page.request.get("/modelo-alunos.csv");
  expect(model.status()).toBe(200);
  expect(await model.text()).toContain("nome;matricula;turma;responsavel;telefone");
});
test("secretary previews an Excel CSV, imports it twice and preserves class history", async ({
  page,
}) => {
  test.setTimeout(120000);
  await login(page, "secretary@demo.example");
  const original = await (await page.request.get("/api/students/lookup")).json();
  const sample = original.students.find((s: { fullName: string }) =>
    /\p{M}/u.test(s.fullName.normalize("NFD")),
  );
  expect(sample).toBeTruthy();
  const fullName = `${sample.fullName} Importação`,
    registration = randomUUID(),
    className = `CSV ${registration.slice(0, 8)}`;
  async function upload(target: string) {
    await page.goto("/alunos/importar");
    await page.getByLabel(t.file, { exact: true }).setInputFiles({
      name: "alunos-ficticios.csv",
      mimeType: "text/csv",
      buffer: Buffer.from(
        `nome;matricula;turma\r\n${fullName};${registration};${target}`,
        "latin1",
      ),
    });
    await page.getByRole("button", { name: t.review, exact: true }).click();
    await expect(page.getByRole("heading", { name: t.reviewTitle })).toBeVisible();
  }
  await upload(className);
  await expect(page.getByText(t.detectedEncoding("Windows-1252"), { exact: true })).toBeVisible();
  await expect(page.getByText(fullName, { exact: true })).toBeVisible();
  let lookup = await (await page.request.get("/api/students/lookup")).json();
  expect(lookup.students.some((s: { fullName: string }) => s.fullName === fullName)).toBe(false);
  await audit(page);
  await page.getByRole("button", { name: t.confirm, exact: true }).click();
  await expect(page.getByRole("heading", { name: t.resultTitle })).toBeVisible();
  await expect(page.getByText(t.imported(1), { exact: true })).toBeVisible();
  lookup = await (await page.request.get("/api/students/lookup")).json();
  const student = lookup.students.find((s: { fullName: string }) => s.fullName === fullName);
  expect(student).toBeTruthy();
  await upload(className);
  await page.getByRole("button", { name: t.confirm, exact: true }).click();
  await expect(page.getByRole("heading", { name: t.resultTitle })).toBeVisible();
  lookup = await (await page.request.get("/api/students/lookup")).json();
  expect(lookup.students.filter((s: { fullName: string }) => s.fullName === fullName)).toHaveLength(
    1,
  );
  await upload(`${className} B`);
  await expect(page.getByText(t.actions.transfer, { exact: false })).toBeVisible();
  await page.getByRole("button", { name: t.confirm, exact: true }).click();
  await expect(page.getByRole("heading", { name: t.resultTitle })).toBeVisible();
  await page.goto(`/alunos/${student.id}`);
  await expect(page.getByRole("heading", { name: t.history, exact: true })).toBeVisible();
  await expect(page.getByText(className, { exact: true })).toBeVisible();
  await expect(page.getByText(`${className} B`, { exact: true })).toBeVisible();
  await audit(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.evaluate(() => {
    document.documentElement.style.fontSize = "200%";
  });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});
test("import errors block confirmation and teachers cannot open student administration", async ({
  page,
}) => {
  await login(page, "secretary@demo.example");
  await page.goto("/alunos/importar");
  await page.getByLabel(t.file, { exact: true }).setInputFiles({
    name: "ficticios-invalidos.csv",
    mimeType: "text/csv",
    buffer: Buffer.from("nome;matricula;turma\nAluno Fictício;;7 A"),
  });
  await page.getByRole("button", { name: t.review, exact: true }).click();
  await expect(page.getByText(t.issues.CSV_REQUIRED, { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: t.confirm, exact: true })).toBeDisabled();
  await audit(page);
  await page.getByRole("button", { name: ptBR.logout, exact: true }).click();
  await expect(page.getByRole("heading", { name: ptBR.loginTitle, exact: true })).toBeVisible();
  await login(page);
  await page.goto("/alunos");
  await expect(page.getByRole("heading", { name: ptBR.noPermission, exact: true })).toBeVisible();
  expect((await page.request.get("/api/students")).status()).toBe(403);
});
test("secretary creates, edits, transfers and inactivates a student through the interface", async ({
  page,
}) => {
  test.setTimeout(90000);
  await login(page, "secretary@demo.example");
  const lookup = await (await page.request.get("/api/students/lookup")).json();
  const fullName = `${lookup.students[0].fullName} Cadastro`,
    classId = lookup.classes[0].id,
    nextClassId = lookup.classes[1].id;
  await page.goto("/alunos/novo");
  await page.getByLabel(t.fullName, { exact: true }).fill(fullName);
  await page.getByLabel(ptBR.occurrences.class, { exact: true }).selectOption(classId);
  await page.getByRole("button", { name: t.save, exact: true }).click();
  await expect(page.getByRole("heading", { name: fullName, exact: true })).toBeVisible();
  await page.getByRole("button", { name: t.editStudent, exact: true }).click();
  await page.getByLabel(t.registration, { exact: true }).fill(randomUUID());
  await page.getByRole("button", { name: t.save, exact: true }).click();
  await expect(page.getByText(t.saved, { exact: true })).toBeVisible();
  await page.getByRole("button", { name: t.transfer, exact: true }).click();
  await page.getByLabel(ptBR.occurrences.class, { exact: true }).selectOption(nextClassId);
  await page.getByRole("button", { name: t.transfer, exact: true }).last().click();
  await expect(page.getByText(t.transferSaved, { exact: true })).toBeVisible();
  await page.getByRole("button", { name: t.deactivate, exact: true }).click();
  await page.getByRole("button", { name: t.confirmDeactivate, exact: true }).click();
  await expect(page.getByText(t.inactive, { exact: true })).toBeVisible();
  await page.getByRole("button", { name: t.reactivate, exact: true }).click();
  await expect(page.getByText(t.active, { exact: true })).toBeVisible();
  await audit(page);
});
