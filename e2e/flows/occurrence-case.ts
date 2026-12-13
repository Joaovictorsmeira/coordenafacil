import AxeBuilder from "@axe-core/playwright";
import { expect, type Page, type TestInfo } from "@playwright/test";
import { returnDay, schoolDay } from "../../apps/web/src/lib/school-time.ts";
import { ptBR } from "../../apps/web/src/strings/pt-BR.ts";
import { studentLookupSchema } from "../../packages/shared/src/occurrences.ts";

const t = ptBR.occurrences;
export async function searchFixture(page: Page) {
  const response = await page.request.get("/api/students/lookup");
  const lookup = studentLookupSchema.parse(await response.json());
  const student = lookup.students.find((item) => /\p{M}/u.test(item.fullName.normalize("NFD")));
  if (!student) throw new Error("Missing accented fictitious name");
  return student;
}
export async function audit(page: Page) {
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations.filter((v) => v.impact === "serious" || v.impact === "critical")).toEqual([]);
}
export async function expectOfflineReady(page: Page) {
  const details = page.locator(".connection-status"),
    summary = details.locator("summary");
  await expect(summary).toHaveText(ptBR.offline.connectionReady);
  if ((await details.getAttribute("open")) === null) await summary.click();
  await expect(page.getByText(ptBR.offline.ready, { exact: true })).toBeVisible();
  await summary.click();
}
export async function login(
  page: Page,
  email = process.env.E2E_TEACHER_EMAIL ?? "teacher1@demo.example",
  options: { shared?: boolean } = {},
) {
  await page.goto("/");
  await page.getByLabel(ptBR.email, { exact: true }).fill(email);
  await page
    .getByLabel(ptBR.password, { exact: true })
    .fill(process.env.E2E_PASSWORD ?? "Demo-escola-2026!");
  await page
    .getByLabel(ptBR.offline.sharedComputer, { exact: true })
    .setChecked(options.shared ?? false);
  await page.getByRole("button", { name: ptBR.enter, exact: true }).click();
  await expect(page.getByRole("link", { name: ptBR.changePassword, exact: true })).toBeVisible();
}
export async function runOccurrenceCase(page: Page, info: TestInfo) {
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
  await login(page, process.env.E2E_COORDINATION_EMAIL ?? "coordination@demo.example");
  await page.goto(path);
  await page.getByRole("link", { name: t.followUp, exact: true }).click();
  await page.getByRole("button", { name: t.assume, exact: true }).click();
  await expect(page.getByText(t.assumed, { exact: true })).toBeVisible();
  await expect(page.locator(".case-status")).toHaveText(t.state.in_progress);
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
  await expect(page.getByText(t.noteSaved, { exact: true })).toBeVisible();
  await page.getByRole("link", { name: t.caseHistory, exact: true }).click();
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
  await page.getByRole("link", { name: t.followUp, exact: true }).click();
  await page.getByRole("button", { name: t.resolve, exact: true }).click();
  await expect(page.locator(".case-status")).toHaveText(t.state.resolved);
  await page.goto("/meus-retornos");
  await expect(page.getByRole("heading", { name: ptBR.tiles.returns })).toBeVisible();
  await expect(page.locator(`a[href="${path}"]`)).toHaveCount(0);
  await page.goto("/ocorrencias");
  await page.getByRole("button", { name: t.status.resolved, exact: true }).click();
  await expect(page.locator(`a[href="${path}"]`).first()).toBeVisible();
  await audit(page);
  await page.locator(`a[href="${path}"]`).first().click();
  await page.getByRole("link", { name: t.followUp, exact: true }).click();
  await page.getByRole("button", { name: t.reopen, exact: true }).click();
  await expect(page.locator(".case-status")).toHaveText(t.state.open);
  await page.getByRole("link", { name: t.overview, exact: true }).click();
  await page.getByText(t.administration, { exact: true }).click();
  await page.getByRole("button", { name: t.delete, exact: true }).click();
  await expect(page.getByRole("dialog", { name: t.deleteTitle })).toBeVisible();
  await audit(page);
  await page.getByRole("button", { name: t.confirmDelete, exact: true }).click();
  await expect(page.getByRole("heading", { name: ptBR.tiles.followUp })).toBeVisible();
  await expect(page.locator(`a[href="${path}"]`)).toHaveCount(0);
}

export async function runStudentSearch(page: Page) {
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
}
