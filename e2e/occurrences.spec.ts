import { expect } from "@playwright/test";
import { ptBR } from "../apps/web/src/strings/pt-BR.ts";
import { test } from "./fixtures.ts";
import {
  audit,
  login,
  runOccurrenceCase,
  runStudentSearch,
  searchFixture,
} from "./flows/occurrence-case.ts";

const t = ptBR.occurrences;
test("three-screen teacher registration and complete coordination follow-up", async ({
  page,
}, info) => {
  test.setTimeout(120000);
  await runOccurrenceCase(page, info);
});

test("an uncertain response retries the same occurrence id without duplicate creation", async ({
  page,
}) => {
  // Shared computers retain manual retries; offline.spec covers automatic queue recovery.
  await login(page, "teacher1@demo.example", { shared: true });
  await page.goto("/ocorrencias/nova");
  await page.getByRole("button", { name: t.chooseByClass, exact: true }).click();
  await page.getByLabel(t.class, { exact: true }).selectOption({ index: 1 });
  await page
    .getByRole("group", { name: t.student, exact: true })
    .getByRole("button")
    .first()
    .click();
  await page.getByRole("button", { name: t.next, exact: true }).click();
  await page.getByRole("group", { name: t.type, exact: true }).getByRole("button").first().click();
  await page.getByRole("button", { name: t.next, exact: true }).click();
  const bodies: unknown[] = [];
  await page.route("**/api/occurrences", async (route) => {
    if (route.request().method() !== "POST") return route.continue();
    bodies.push(route.request().postDataJSON());
    if (bodies.length === 1) {
      const response = await route.fetch();
      expect(response.status()).toBe(201);
      await route.abort();
    } else await route.continue();
  });
  await page.getByRole("button", { name: t.save, exact: true }).click();
  await expect(page.getByText(ptBR.errors.NETWORK, { exact: true })).toBeVisible();
  await page.getByRole("button", { name: t.save, exact: true }).click();
  await expect(page.getByRole("heading", { name: t.saved, exact: true })).toBeVisible();
  expect(bodies).toHaveLength(2);
  expect(bodies[0]).toEqual(bodies[1]);
  await page.getByRole("link", { name: t.view, exact: true }).click();
  await expect(page.getByRole("heading", { name: t.detail })).toBeVisible();
  await page.getByRole("link", { name: t.caseHistory, exact: true }).click();
  await expect(
    page.locator(".timeline h3").filter({ hasText: t.events["occurrence.create"] }),
  ).toHaveCount(1);
});
test("new pages remain usable at 360px and 200 percent text", async ({ page }) => {
  test.setTimeout(60000);
  await page.setViewportSize({ width: 360, height: 800 });
  await login(page, "direction@demo.example");
  for (let i = 0; i < 4; i++) await page.getByRole("button", { name: ptBR.largerLabel }).click();
  for (const path of ["/ocorrencias/nova", "/ocorrencias", "/meus-retornos"]) {
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    if (path === "/ocorrencias/nova") {
      await page.getByRole("button", { name: t.chooseByClass, exact: true }).click();
      await expect(page.getByLabel(t.class, { exact: true })).toBeVisible();
      await page.getByLabel(t.class, { exact: true }).selectOption({ index: 1 });
      await page
        .getByRole("group", { name: t.student, exact: true })
        .getByRole("button")
        .first()
        .click();
      await page.getByRole("button", { name: t.next, exact: true }).click();
      await page
        .getByRole("group", { name: t.type, exact: true })
        .getByRole("button")
        .first()
        .click();
    } else if (path === "/ocorrencias") {
      await page.getByText(t.filters, { exact: true }).click();
      await expect(page.getByLabel(t.student, { exact: true })).toBeVisible();
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
    await audit(page);
    if (path === "/ocorrencias/nova") {
      await page.getByRole("button", { name: t.next, exact: true }).click();
      await expect(page.getByRole("heading", { name: t.review })).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
        true,
      );
      await audit(page);
    }
  }
});
test("secretary cannot open occurrence screens and only direction controls SIGE", async ({
  page,
}) => {
  await login(page, "secretary@demo.example");
  for (const path of ["/ocorrencias", "/ocorrencias/nova", "/meus-retornos"]) {
    await page.goto(path);
    await expect(page.getByRole("heading", { name: ptBR.noPermission })).toBeVisible();
  }
  await page.getByRole("button", { name: ptBR.logout, exact: true }).click();
  await expect(page.getByRole("heading", { name: ptBR.loginTitle })).toBeVisible();
  await login(page, "direction@demo.example");
  await page.goto("/ocorrencias");
  await page.getByText(t.sigeSettings, { exact: true }).click();
  await page.getByLabel(t.sigeEnable, { exact: true }).check();
  await page.getByRole("button", { name: t.saveSettings, exact: true }).click();
  await expect(page.getByText(t.changed, { exact: true })).toBeVisible();
  await page.goto("/ocorrencias/nova");
  await page.getByRole("button", { name: t.chooseByClass, exact: true }).click();
  await page.getByLabel(t.class, { exact: true }).selectOption({ index: 1 });
  await page
    .getByRole("group", { name: t.student, exact: true })
    .getByRole("button")
    .first()
    .click();
  await page.getByRole("button", { name: t.next, exact: true }).click();
  await page.getByLabel(t.sigeDone, { exact: true }).check();
  await expect(page.getByLabel(t.sigeDate, { exact: true })).toBeVisible();
  await audit(page);
  await page.goto("/ocorrencias");
  await page.getByText(t.sigeSettings, { exact: true }).click();
  await page.getByLabel(t.sigeEnable, { exact: true }).uncheck();
  await page.getByRole("button", { name: t.saveSettings, exact: true }).click();
  await expect(page.getByText(t.changed, { exact: true })).toBeVisible();
  await page.getByRole("button", { name: ptBR.logout, exact: true }).click();
  await expect(page.getByRole("heading", { name: ptBR.loginTitle })).toBeVisible();
  await login(page, "coordination@demo.example");
  await page.goto("/ocorrencias");
  await expect(page.getByText(t.sigeSettings, { exact: true })).toHaveCount(0);
});

test("student search accepts accents and a typo without putting the name in URLs", async ({
  page,
}) => {
  test.setTimeout(60000);
  await runStudentSearch(page);
});

test("student search recovers after failure and cancels results for an edited name", async ({
  page,
}) => {
  test.setTimeout(60000);
  await login(page, "teacher1@demo.example", { shared: true });
  const student = await searchFixture(page);
  await page.goto("/ocorrencias/nova");
  await page.route("**/api/students/search", (route) => route.abort());
  await page.getByLabel(t.searchName, { exact: true }).fill(student.fullName);
  await expect(page.getByText(ptBR.errors.NETWORK, { exact: true })).toBeVisible();
  await page.unroute("**/api/students/search");
  let release: () => void = () => {},
    started: () => void = () => {},
    finished: () => void = () => {};
  const waiting = new Promise<void>((resolve) => {
    release = resolve;
  });
  const firstStarted = new Promise<void>((resolve) => {
    started = resolve;
  });
  const firstFinished = new Promise<void>((resolve) => {
    finished = resolve;
  });
  await page.route("**/api/students/search", async (route) => {
    if (route.request().postDataJSON().q !== student.fullName) return route.continue();
    const response = await route.fetch();
    started();
    await waiting;
    try {
      await route.fulfill({ response });
    } finally {
      finished();
    }
  });
  await page.getByRole("button", { name: ptBR.retry, exact: true }).click();
  await firstStarted;
  try {
    const canceled = page.waitForEvent(
      "requestfailed",
      (request) => new URL(request.url()).pathname === "/api/students/search",
    );
    await page.getByLabel(t.searchName, { exact: true }).fill("zzzzzzzzzzzzzzzz");
    await canceled;
    await expect(page.getByText(t.searchEmpty, { exact: true })).toBeVisible();
  } finally {
    release();
  }
  await firstFinished;
  await expect(page.getByRole("group", { name: t.searchResults, exact: true })).toHaveCount(0);
  await expect(page.getByText(ptBR.errors.NETWORK, { exact: true })).toHaveCount(0);
  await audit(page);
});

test("choosing a suggestion shows one identity and allows changing it by keyboard", async ({
  page,
}) => {
  await login(page);
  const student = await searchFixture(page);
  await page.goto("/ocorrencias/nova");
  await expect(page.getByLabel(t.class, { exact: true })).toHaveCount(0);
  await expect(page.getByLabel(t.searchName, { exact: true })).toBeVisible();
  await page.clock.install();
  const searches: unknown[] = [];
  page.on("request", (request) => {
    if (new URL(request.url()).pathname === "/api/students/search")
      searches.push(request.postDataJSON());
  });
  await page.getByLabel(t.searchName, { exact: true }).fill(student.fullName.slice(0, 1));
  await page.clock.runFor(500);
  expect(searches).toHaveLength(0);
  await page.getByLabel(t.searchName, { exact: true }).fill(student.fullName.slice(0, 3));
  await page.clock.runFor(150);
  await page.getByLabel(t.searchName, { exact: true }).fill(student.fullName.slice(0, 4));
  await page.clock.runFor(150);
  expect(searches).toHaveLength(0);
  await page.getByLabel(t.searchName, { exact: true }).fill(student.fullName);
  await page.clock.runFor(300);
  const result = page
    .getByRole("group", { name: t.searchResults, exact: true })
    .getByRole("button", {
      name: `${student.fullName} · ${student.className ?? t.noClass}`,
      exact: true,
    });
  await expect(result).toBeVisible();
  expect(searches).toEqual([{ q: student.fullName }]);
  await result.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByText(student.fullName, { exact: true })).toHaveCount(1);
  await expect(page.getByLabel(t.searchName, { exact: true })).toHaveCount(0);
  await expect(page.getByRole("group", { name: t.recent, exact: true })).toHaveCount(0);
  await expect(page.getByRole("group", { name: t.searchResults, exact: true })).toHaveCount(0);
  await expect(page.locator(".selected-student")).toBeFocused();
  await page.getByRole("button", { name: t.changeStudent, exact: true }).focus();
  await page.keyboard.press("Enter");
  await expect(page.getByLabel(t.searchName, { exact: true })).toBeFocused();
  await expect(page.getByLabel(t.searchName, { exact: true })).toHaveValue("");
  await expect(page.locator(".selected-student")).toHaveCount(0);
  await audit(page);
});
