import { randomUUID } from "node:crypto";
import { expect } from "@playwright/test";
import { ptBR } from "../apps/web/src/strings/pt-BR.ts";
import { test } from "./fixtures.ts";
import { audit, login } from "./flows/occurrence-case.ts";

const t = ptBR.students,
  occurrence = ptBR.occurrences;
test("coordination registers name and class in three steps and retries atomically", async ({
  page,
}) => {
  test.setTimeout(90000);
  await login(page, "coordination@demo.example", { shared: true });
  const lookup = await (await page.request.get("/api/students/lookup")).json();
  const fullName = `${lookup.students[0].fullName} Manual ${randomUUID().slice(0, 8)}`;
  const schoolClass = lookup.classes[0];
  await page.goto("/ocorrencias/nova");
  await page.getByRole("button", { name: t.quick, exact: true }).click();
  await expect(page.getByLabel(t.quickName, { exact: true })).toBeFocused();
  await page.getByLabel(t.quickName, { exact: true }).fill(fullName);
  await page.getByLabel(occurrence.class, { exact: true }).selectOption(schoolClass.id);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.evaluate(() => {
    document.documentElement.style.fontSize = "200%";
  });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await audit(page);
  await page.screenshot({ path: "test-results/manual-student-mobile.png", fullPage: true });
  await page.getByRole("button", { name: t.useStudent, exact: true }).click();
  await expect(page.getByText(fullName, { exact: true })).toHaveCount(1);
  await page.getByRole("button", { name: occurrence.next, exact: true }).click();
  await expect(page.getByText(ptBR.step(2, 3), { exact: true })).toBeVisible();
  await page
    .getByRole("group", { name: occurrence.type, exact: true })
    .getByRole("button")
    .first()
    .click();
  await page.getByRole("button", { name: occurrence.next, exact: true }).click();
  await expect(page.getByText(ptBR.step(3, 3), { exact: true })).toBeVisible();
  await expect(page.getByText(t.quickPending, { exact: true })).toBeVisible();
  const before = await (await page.request.get("/api/students/lookup")).json();
  expect(before.students.some((s: { fullName: string }) => s.fullName === fullName)).toBe(false);
  let lost = false;
  await page.route("**/api/occurrences", async (route) => {
    if (route.request().method() === "POST" && !lost) {
      lost = true;
      await route.fetch();
      await route.abort();
    } else await route.continue();
  });
  await page.getByRole("button", { name: occurrence.save, exact: true }).click();
  await expect(page.getByText(ptBR.errors.NETWORK, { exact: true })).toBeVisible();
  await page.getByRole("button", { name: occurrence.save, exact: true }).click();
  await expect(page.getByRole("heading", { name: occurrence.saved, exact: true })).toBeVisible();
  const after = await (await page.request.get("/api/students/lookup")).json();
  const students = after.students.filter((s: { fullName: string }) => s.fullName === fullName);
  expect(students).toHaveLength(1);
  expect(students[0].classId).toBe(schoolClass.id);
  const detail = await (await page.request.get(`/api/students/${students[0].id}/details`)).json();
  expect(detail.enrollments).toHaveLength(1);
  await page.getByRole("link", { name: occurrence.view, exact: true }).click();
  await expect(page.getByText(fullName, { exact: true })).toBeVisible();
  await audit(page);
});
test("manual entry offers an existing identity and requires explicit homonym choice", async ({
  page,
}) => {
  await login(page, "coordination@demo.example");
  const lookup = await (await page.request.get("/api/students/lookup")).json();
  const student = lookup.students[0];
  await page.goto("/ocorrencias/nova");
  await page.getByRole("button", { name: t.quick, exact: true }).click();
  await page.getByLabel(t.quickName, { exact: true }).fill(student.fullName);
  await page.getByLabel(occurrence.class, { exact: true }).selectOption(student.classId);
  await expect(page.getByText(t.existingMatch, { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: t.useStudent, exact: true })).toBeDisabled();
  await page.getByLabel(t.otherHomonym, { exact: true }).check();
  await expect(page.getByRole("button", { name: t.useStudent, exact: true })).toBeEnabled();
  await page
    .getByRole("button", {
      name: t.existingStudentLabel(student.fullName, student.className),
      exact: true,
    })
    .click();
  await expect(page.getByText(student.fullName, { exact: true })).toHaveCount(1);
  await expect(page.getByText(t.quickPending, { exact: true })).toHaveCount(0);
  await page.getByRole("button", { name: occurrence.changeStudent, exact: true }).click();
  await expect(page.getByLabel(occurrence.searchName, { exact: true })).toBeVisible();
  await page.getByRole("button", { name: ptBR.logout, exact: true }).click();
  await expect(page.getByRole("heading", { name: ptBR.loginTitle, exact: true })).toBeVisible();
  await login(page);
  await page.goto("/ocorrencias/nova");
  await expect(page.getByLabel(occurrence.searchName, { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: t.quick, exact: true })).toHaveCount(0);
});
