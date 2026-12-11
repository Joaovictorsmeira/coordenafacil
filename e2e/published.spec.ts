import { expect } from "@playwright/test";
import { ptBR } from "../apps/web/src/strings/pt-BR.ts";
import { test } from "./fixtures.ts";
import { runOccurrenceCase, runStudentSearch } from "./flows/occurrence-case.ts";

test("published demo completes the same fictitious case and three-screen teacher flow", async ({
  page,
}, info) => {
  test.setTimeout(180000);
  const config = await page.request.get("/api/public/config");
  expect(config.status()).toBe(200);
  expect(await config.json()).toEqual({ environment: "demo" });
  await page.goto("/");
  await expect(page.getByText(ptBR.demoNotice)).toBeVisible();
  await runOccurrenceCase(page, info);
});
test("published demo searches accented fictitious names with a spelling error", async ({
  page,
}) => {
  test.setTimeout(90000);
  await runStudentSearch(page);
});
