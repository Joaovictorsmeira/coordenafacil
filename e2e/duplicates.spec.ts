import { expect, type Page } from "@playwright/test";
import { dateInput, schoolDay } from "../apps/web/src/lib/school-time.ts";
import type { QueueRow } from "../apps/web/src/offline/database.ts";
import { ptBR } from "../apps/web/src/strings/pt-BR.ts";
import { test } from "./fixtures.ts";
import { audit, login } from "./flows/occurrence-case.ts";

const t = ptBR.duplicates,
  o = ptBR.occurrences;
async function leave(page: Page) {
  await page.getByRole("button", { name: ptBR.logout, exact: true }).click();
  await expect(page.getByRole("heading", { name: ptBR.loginTitle, exact: true })).toBeVisible();
}
async function preparePair(page: Page) {
  await login(page, "coordination@demo.example");
  const session = await (await page.request.get("/api/auth/me")).json();
  const lookup = await (await page.request.get("/api/students/lookup")).json();
  const options = await (await page.request.get("/api/occurrences/options")).json();
  const student = {
    id: crypto.randomUUID(),
    fullName: `Aluno Fictício ${crypto.randomUUID().slice(0, 8)}`,
    className: String(lookup.classes[0].name),
  };
  const headers = { "x-csrf-token": session.csrfToken, "x-occurrence-review": "1" };
  expect(
    (
      await page.request.post("/api/students", {
        headers,
        data: {
          id: student.id,
          fullName: student.fullName,
          classId: lookup.classes[0].id,
          startDate: schoolDay(new Date(), options.timezone),
        },
      })
    ).status(),
  ).toBe(201);
  const otherId = crypto.randomUUID(),
    when = new Date().toISOString();
  const privateText = "Conteúdo fictício exclusivo do registro anterior.";
  expect(
    (
      await page.request.post("/api/occurrences", {
        headers,
        data: {
          id: otherId,
          studentId: student.id,
          typeId: options.types[1].id,
          occurredAt: when,
          client_created_at: when,
          description: privateText,
        },
      })
    ).status(),
  ).toBe(201);
  await leave(page);
  await login(page, "teacher1@demo.example");
  await expect(page.getByText(ptBR.offline.ready, { exact: true })).toBeVisible();
  return { student, otherId, privateText, when, timezone: String(options.timezone) };
}
async function register(page: Page, fixture: Awaited<ReturnType<typeof preparePair>>) {
  await page.getByRole("link", { name: ptBR.tiles.register, exact: true }).click();
  await page.getByLabel(o.searchName, { exact: true }).fill(fixture.student.fullName);
  const selected = page.getByRole("button", {
    name: `${fixture.student.fullName} · ${fixture.student.className}`,
    exact: true,
  });
  await expect(selected).toBeVisible();
  await selected.click();
  await page.getByRole("button", { name: o.next, exact: true }).click();
  await page.getByRole("group", { name: o.type, exact: true }).getByRole("button").first().click();
  await page
    .getByLabel(o.description, { exact: true })
    .fill("Relato fictício feito pelo próprio professor.");
  await page.getByRole("button", { name: o.changeTime, exact: true }).click();
  await page
    .getByLabel(o.when, { exact: true })
    .fill(dateInput(new Date(fixture.when), fixture.timezone));
  await page.getByRole("button", { name: o.next, exact: true }).click();
  await page.getByRole("button", { name: o.save, exact: true }).click();
}
const detail = async (page: Page, id: string) =>
  (
    await page.request.get(`/api/occurrences/${id}`, { headers: { "x-occurrence-review": "1" } })
  ).json();
async function queue(page: Page): Promise<QueueRow[]> {
  return page.evaluate(
    () =>
      new Promise<QueueRow[]>((resolve, reject) => {
        const open = indexedDB.open("coordenafacil-offline");
        open.onerror = () => reject(new Error("Could not open fixture"));
        open.onsuccess = () => {
          const db = open.result,
            rows = db.transaction("queue", "readonly").objectStore("queue").getAll();
          rows.onsuccess = () => {
            resolve(rows.result);
            db.close();
          };
          rows.onerror = () => {
            reject(new Error("Could not read fixture"));
            db.close();
          };
        };
      }),
  );
}

test("teacher can defer and keep a saved case, while coordination sees both possible duplicates", async ({
  page,
}) => {
  test.setTimeout(90000);
  const fixture = await preparePair(page);
  const created = page.waitForResponse(
    (response) =>
      new URL(response.url()).pathname === "/api/occurrences" &&
      response.request().method() === "POST",
  );
  await register(page, fixture);
  const response = await created,
    record = await response.json();
  expect(response.status()).toBe(201);
  expect(record.reason).toBe("possible_duplicate");
  await expect(page.getByRole("heading", { name: o.saved, exact: true })).toBeVisible();
  const warning = page.getByRole("region", { name: t.title, exact: true });
  await expect(warning.getByText(t.message, { exact: true })).toBeVisible();
  await expect(page.getByText(fixture.privateText, { exact: true })).toHaveCount(0);
  for (const label of [t.keep, t.withdraw, t.later])
    await expect(warning.getByRole("button", { name: label, exact: true })).toBeVisible();
  await audit(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.evaluate(() => {
    document.documentElement.style.fontSize = "200%";
    window.scrollTo(0, 0);
  });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.screenshot({ path: "test-results/duplicate-warning-mobile.png", fullPage: true });
  await warning.getByRole("button", { name: t.later, exact: true }).click();
  await expect(warning).toHaveCount(0);
  expect((await detail(page, record.id)).occurrence.reviewFlag).toBe("possible_duplicate");
  await leave(page);
  await login(page, "coordination@demo.example");
  await page.goto("/ocorrencias");
  await page.getByText(o.filters, { exact: true }).click();
  await page.getByLabel(o.student, { exact: true }).selectOption(fixture.student.id);
  await page.getByRole("button", { name: o.applyFilters, exact: true }).click();
  const cards = page.getByRole("listitem").filter({ hasText: fixture.student.fullName });
  await expect(cards).toHaveCount(2);
  await expect(cards.getByText(t.badge, { exact: true })).toHaveCount(2);
  await leave(page);
  await login(page, "teacher1@demo.example");
  await page.goto(`/ocorrencias/${record.id}`);
  await expect(warning).toBeVisible();
  await warning.getByRole("button", { name: t.keep, exact: true }).click();
  await expect(warning).toHaveCount(0);
  expect((await detail(page, record.id)).occurrence.reviewFlag).toBe("none");
  expect((await page.request.get(`/api/occurrences/${fixture.otherId}`)).status()).toBe(403);
});

test("withdraw removes only the flagged author's report and preserves the previous record", async ({
  page,
}) => {
  const fixture = await preparePair(page);
  const created = page.waitForResponse(
    (response) =>
      new URL(response.url()).pathname === "/api/occurrences" &&
      response.request().method() === "POST",
  );
  await register(page, fixture);
  const record = await (await created).json();
  await page.getByRole("button", { name: t.withdraw, exact: true }).click();
  await expect(page.getByRole("heading", { name: t.withdrawn, exact: true })).toBeVisible();
  await expect(page.getByRole("link", { name: o.view, exact: true })).toHaveCount(0);
  expect((await page.request.get(`/api/occurrences/${record.id}`)).status()).toBe(404);
  await leave(page);
  await login(page, "coordination@demo.example");
  expect((await detail(page, fixture.otherId)).occurrence.description).toBe(fixture.privateText);
  expect((await page.request.get(`/api/occurrences/${record.id}`)).status()).toBe(404);
});

test("sync after reopening offers a private review without resending the saved duplicate", async ({
  page,
  context,
}) => {
  test.setTimeout(90000);
  const fixture = await preparePair(page);
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload();
  await expect(page.getByText(ptBR.offline.ready, { exact: true })).toBeVisible();
  await context.setOffline(true);
  await register(page, fixture);
  await expect(page.getByRole("heading", { name: ptBR.offline.saved, exact: true })).toBeVisible();
  const [stored] = await queue(page);
  if (!stored) throw new Error("Missing fixture queue row");
  await page.reload();
  await expect(page.getByText(ptBR.offline.pending(1), { exact: true })).toBeVisible();
  let deliveries = 0;
  await page.route("**/api/sync/push", async (route) => {
    if (++deliveries === 1) {
      expect((await route.fetch()).status()).toBe(200);
      await route.abort();
    } else await route.continue();
  });
  await context.setOffline(false);
  await expect(page.getByRole("link", { name: t.openReview, exact: true })).toBeVisible({
    timeout: 30000,
  });
  expect(deliveries).toBeGreaterThanOrEqual(2);
  await expect(page.getByText(ptBR.offline.pending(1), { exact: true })).toHaveCount(0);
  const receipt = (await queue(page)).find((row) => row.id === stored.id);
  expect(receipt).toMatchObject({
    status: "synced",
    data: null,
    reviewReason: "possible_duplicate",
  });
  await page.getByRole("link", { name: t.openReview, exact: true }).click();
  const warning = page.getByRole("region", { name: t.title, exact: true });
  await expect(warning).toBeVisible();
  await expect(page.getByText(fixture.privateText, { exact: true })).toHaveCount(0);
  await audit(page);
  await warning.getByRole("button", { name: t.keep, exact: true }).click();
  await expect(warning).toHaveCount(0);
  await expect
    .poll(async () => (await queue(page)).find((row) => row.id === stored.id)?.reviewReason)
    .toBeUndefined();
  const list = await page.request.get(`/api/occurrences?studentId=${fixture.student.id}`);
  expect(
    (await list.json()).items.filter((item: { id: string }) => item.id === stored.id),
  ).toHaveLength(1);
});
