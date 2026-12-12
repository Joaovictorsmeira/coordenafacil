import { randomUUID } from "node:crypto";
import { readFile, writeFile } from "node:fs/promises";
import { expect } from "@playwright/test";
import { ptBR } from "../apps/web/src/strings/pt-BR.ts";
import { test } from "./fixtures.ts";
import { audit, login } from "./flows/occurrence-case.ts";

test("a waiting application update offers a visible button and preserves a draft until confirmed", async ({
  page,
}) => {
  await login(page, "secretary@demo.example");
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload();
  await page.goto("/alunos/novo");
  const field = page.getByLabel(ptBR.students.fullName, { exact: true });
  await field.fill("Nome Fictício Ainda Não Salvo");
  const worker = new URL("../apps/web/dist/sw.js", import.meta.url),
    original = await readFile(worker, "utf8");
  try {
    await writeFile(worker, `${original}\n// update-fixture-${randomUUID()}\n`);
    await page.evaluate(async () => {
      const registration = await navigator.serviceWorker.ready;
      await registration.update();
    });
    await expect
      .poll(() => page.evaluate(async () => !!(await navigator.serviceWorker.ready).waiting))
      .toBe(true);
    await expect(
      page.getByRole("button", { name: "Atualizar aplicativo", exact: true }),
    ).toBeVisible();
    await expect(field).toHaveValue("Nome Fictício Ainda Não Salvo");
    await audit(page);
    await expect(
      page.getByText("Salve o que estiver preenchendo antes de atualizar.", { exact: true }),
    ).toBeVisible();
    const reloaded = page.waitForEvent("load");
    await page.getByRole("button", { name: "Atualizar aplicativo", exact: true }).click();
    await reloaded;
    await expect(
      page.getByRole("button", { name: "Atualizar aplicativo", exact: true }),
    ).toHaveCount(0);
    await expect
      .poll(() => page.evaluate(async () => !!(await navigator.serviceWorker.ready).waiting))
      .toBe(false);
  } finally {
    await writeFile(worker, original);
  }
});
