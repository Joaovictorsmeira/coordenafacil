import AxeBuilder from "@axe-core/playwright";
import { expect, type Page, test } from "@playwright/test";
import { returnDay, schoolDay } from "../apps/web/src/lib/school-time.ts";
import { ptBR } from "../apps/web/src/strings/pt-BR.ts";
import { studentLookupSchema } from "../packages/shared/src/occurrences.ts";

const t = ptBR.occurrences;
async function searchFixture(page: Page) {
  const response = await page.request.get("/api/students/lookup");
  const lookup = studentLookupSchema.parse(await response.json());
  const student = lookup.students.find((item) => /\p{M}/u.test(item.fullName.normalize("NFD")));
  if (!student) throw new Error("Missing accented fictitious name");
  return student;
}
async function audit(page: Page) {
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations.filter((v) => v.impact === "serious" || v.impact === "critical")).toEqual([]);
}
async function login(page: Page, email = "teacher1@demo.example") {
  await page.goto("/");
  await page.getByLabel(ptBR.email, { exact: true }).fill(email);
  await page.getByLabel(ptBR.password, { exact: true }).fill("Demo-escola-2026!");
  await page.getByRole("button", { name: ptBR.enter, exact: true }).click();
  await expect(page.getByRole("link", { name: ptBR.changePassword, exact: true })).toBeVisible();
}
test("three-screen teacher registration and complete coordination follow-up", async ({
  page,
}, info) => {
  test.setTimeout(120000);
  await login(page);
  let interactions = 0;
  const screens = new Set<string>();
  async function screen(step: number, title: string) {
    await expect(page.getByRole("heading", { name: title, exact: true })).toBeVisible();
    await expect(page.getByText(ptBR.step(step, 3), { exact: true })).toBeVisible();
    screens.add(title);
    await audit(page);
  }
  await page.getByRole("link", { name: ptBR.tiles.register, exact: false }).click();
  interactions++;
  await screen(1, t.who);
  const selectedStudent = await searchFixture(page);
  await page.getByLabel(t.searchName, { exact: true }).fill(selectedStudent.fullName);
  interactions++;
  await page
    .getByRole("group", { name: t.searchResults, exact: true })
    .getByRole("button", {
      name: `${selectedStudent.fullName} · ${selectedStudent.className ?? t.noClass}`,
      exact: true,
    })
    .click();
  interactions++;
  await page.getByRole("button", { name: t.next, exact: true }).click();
  interactions++;
  await screen(2, t.what);
  await page.getByRole("group", { name: t.type, exact: true }).getByRole("button").first().click();
  interactions++;
  await page
    .getByLabel(t.description, { exact: true })
    .fill("Registro fictício para avaliação do fluxo completo.");
  interactions++;
  await page.getByRole("button", { name: t.next, exact: true }).click();
  interactions++;
  await screen(3, t.review);
  await page.getByRole("button", { name: t.save, exact: true }).click();
  interactions++;
  await expect(page.getByRole("heading", { name: t.saved, exact: true })).toBeVisible();
  expect(screens.size).toBe(3);
  expect(screens.size).toBeLessThanOrEqual(3);
  expect(interactions).toBe(8);
  await info.attach("teacher-flow-count", {
    body: JSON.stringify({ interactions, screens: screens.size }),
    contentType: "application/json",
  });
  await audit(page);
  await page.getByRole("link", { name: t.view, exact: true }).click();
  const path = new URL(page.url()).pathname;
  await expect(page.getByRole("heading", { name: t.detail, exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: t.assume })).toHaveCount(0);
  await page.getByRole("link", { name: t.edit, exact: true }).click();
  await expect(page.getByLabel(t.description, { exact: true })).toHaveValue(
    "Registro fictício para avaliação do fluxo completo.",
  );
  await audit(page);
  await page
    .getByLabel(t.description, { exact: true })
    .fill("Relato fictício corrigido para acompanhamento.");
  await page.getByRole("button", { name: t.saveEdit, exact: true }).click();
  await expect(
    page.getByText("Relato fictício corrigido para acompanhamento.", { exact: true }),
  ).toBeVisible();
  await page.getByRole("link", { name: t.backToList, exact: true }).click();
  await expect(page.getByRole("heading", { name: ptBR.tiles.mine })).toBeVisible();
  await expect(page.locator(`a[href="${path}"]`).first()).toBeVisible();
  await audit(page);
  await page.getByRole("button", { name: ptBR.logout, exact: true }).click();
  await expect(page.getByRole("heading", { name: ptBR.loginTitle })).toBeVisible();
  await login(page, "coordination@demo.example");
  await page.goto(path);
  await page.getByRole("button", { name: t.assume, exact: true }).click();
  await expect(page.getByText(t.assumed, { exact: true })).toBeVisible();
  await expect(page.locator(".summary dd").filter({ hasText: t.state.in_progress })).toBeVisible();
  await page.getByRole("button", { name: t.tomorrow, exact: true }).click();
  await expect(page.getByLabel(t.returnDate, { exact: true })).toHaveValue(
    returnDay(new Date(), 1, "America/Sao_Paulo"),
  );
  const today = schoolDay(new Date(), "America/Sao_Paulo");
  await page.getByLabel(t.returnDate, { exact: true }).fill(today);
  await page.getByRole("button", { name: t.saveReturn, exact: true }).click();
  await expect(page.getByText(new RegExp(t.today))).toBeVisible();
  await page
    .getByLabel(t.note, { exact: true })
    .fill("Conversa fictícia realizada. Combinado retorno para hoje.");
  await page.getByRole("button", { name: t.saveNote, exact: true }).click();
  await expect(
    page.getByText("Conversa fictícia realizada. Combinado retorno para hoje.", { exact: true }),
  ).toBeVisible();
  await audit(page);
  await page.getByRole("link", { name: t.historyLink, exact: true }).click();
  await expect(page.getByRole("heading", { name: t.history, exact: true })).toBeVisible();
  await expect(page.locator(`a[href="${path}"]`).first()).toBeVisible();
  await audit(page);
  await page.goto("/meus-retornos");
  await expect(page.locator(`a[href="${path}"]`).first()).toBeVisible();
  await expect(page.getByText(new RegExp(t.today)).first()).toBeVisible();
  await audit(page);
  await page.locator(`a[href="${path}"]`).first().click();
  await page.getByRole("button", { name: t.resolve, exact: true }).click();
  await expect(page.locator(".summary dd").filter({ hasText: t.state.resolved })).toBeVisible();
  await page.goto("/meus-retornos");
  await expect(page.getByRole("heading", { name: ptBR.tiles.returns })).toBeVisible();
  await expect(page.locator(`a[href="${path}"]`)).toHaveCount(0);
  await page.goto("/ocorrencias");
  await page.getByRole("button", { name: t.status.resolved, exact: true }).click();
  await expect(page.locator(`a[href="${path}"]`).first()).toBeVisible();
  await audit(page);
  await page.locator(`a[href="${path}"]`).first().click();
  await page.getByRole("button", { name: t.reopen, exact: true }).click();
  await expect(page.locator(".summary dd").filter({ hasText: t.state.open })).toBeVisible();
  await page.getByRole("button", { name: t.delete, exact: true }).click();
  await expect(page.getByRole("dialog", { name: t.deleteTitle })).toBeVisible();
  await audit(page);
  await page.getByRole("button", { name: t.confirmDelete, exact: true }).click();
  await expect(page.getByRole("heading", { name: ptBR.tiles.followUp })).toBeVisible();
  await expect(page.locator(`a[href="${path}"]`)).toHaveCount(0);
});
test("an uncertain response retries the same occurrence id without duplicate creation", async ({
  page,
}) => {
  await login(page);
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
  await login(page);
  const student = await searchFixture(page);
  const term = student.fullName.normalize("NFD").replace(/\p{M}/gu, "").toUpperCase();
  const requests: { method: string; query: string; body: unknown }[] = [];
  page.on("request", (request) => {
    const url = new URL(request.url());
    if (url.pathname === "/api/students/search")
      requests.push({ method: request.method(), query: url.search, body: request.postDataJSON() });
  });
  await page.goto("/ocorrencias/nova");
  await page.getByLabel(t.searchName, { exact: true }).fill(term);
  const results = page.getByRole("group", { name: t.searchResults, exact: true });
  const choice = `${student.fullName} · ${student.className ?? t.noClass}`;
  await expect(results.getByRole("button", { name: choice, exact: true })).toBeVisible();
  expect(await results.getByRole("button").count()).toBeLessThanOrEqual(20);
  await audit(page);
  const typo = `${term.slice(0, 2)}X${term.slice(2)}`;
  await page.getByLabel(t.searchName, { exact: true }).fill(typo);
  await results.getByRole("button", { name: choice, exact: true }).click();
  await expect(page.locator(".selected-student")).toContainText(student.fullName);
  await expect(page.getByLabel(t.searchName, { exact: true })).toHaveCount(0);
  await expect(page.getByLabel(t.class, { exact: true })).toHaveCount(0);
  await expect(results).toHaveCount(0);
  await expect(page.getByText(student.fullName, { exact: true })).toHaveCount(1);
  await expect(page.locator(".selected-student")).toBeFocused();
  await page.getByRole("button", { name: t.next, exact: true }).click();
  await expect(page.getByRole("heading", { name: t.what, exact: true })).toBeVisible();
  expect(requests).toEqual([
    { method: "POST", query: "", body: { q: term } },
    { method: "POST", query: "", body: { q: typo } },
  ]);
  expect(new URL(page.url()).search).toBe("");
});

test("student search recovers after failure and cancels results for an edited name", async ({
  page,
}) => {
  test.setTimeout(60000);
  await login(page);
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
