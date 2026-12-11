import { expect, type Page, test } from "@playwright/test";
import { sharp } from "../apps/api/test/image-tools.ts";
import type { QueueRow } from "../apps/web/src/offline/database.ts";
import { errorMessage, ptBR } from "../apps/web/src/strings/pt-BR.ts";
import { audit, login, searchFixture } from "./flows/occurrence-case.ts";

const t = ptBR.offline,
  o = ptBR.occurrences,
  c = ptBR.certificates;
async function rows(page: Page): Promise<QueueRow[]> {
  return page.evaluate(
    () =>
      new Promise<QueueRow[]>((resolve, reject) => {
        const open = indexedDB.open("coordenafacil-offline");
        open.onerror = () => reject(new Error("Could not open fixture database"));
        open.onsuccess = () => {
          const db = open.result,
            request = db.transaction("queue", "readonly").objectStore("queue").getAll();
          request.onsuccess = () => {
            resolve(request.result);
            db.close();
          };
          request.onerror = () => {
            reject(new Error("Could not read fixture queue"));
            db.close();
          };
        };
      }),
  );
}
async function prepared(page: Page, email = "teacher1@demo.example") {
  await login(page, email);
  await expect(page.getByText(t.ready, { exact: true })).toBeVisible();
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload();
  await expect(page.getByText(t.ready, { exact: true })).toBeVisible();
  expect(await page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
}
async function record(
  page: Page,
  student: Awaited<ReturnType<typeof searchFixture>>,
  description: string,
) {
  await page.getByRole("link", { name: ptBR.tiles.register, exact: true }).click();
  await page.getByLabel(o.searchName, { exact: true }).fill(student.fullName);
  await page
    .getByRole("button", { name: `${student.fullName} · ${student.className}`, exact: true })
    .click();
  await page.getByRole("button", { name: o.next, exact: true }).click();
  await page.getByRole("group", { name: o.type, exact: true }).getByRole("button").first().click();
  await page.getByLabel(o.description, { exact: true }).fill(description);
  await page.getByRole("button", { name: o.next, exact: true }).click();
  await page.getByRole("button", { name: o.save, exact: true }).click();
}

test("offline occurrence survives reopening and a lost sync response, then reaches coordination once", async ({
  page,
  context,
}) => {
  test.setTimeout(90000);
  await prepared(page);
  const student = await searchFixture(page);
  await context.setOffline(true);
  await expect(page.getByText(t.disconnected, { exact: true })).toBeVisible();
  await record(page, student, "Relato fictício guardado sem conexão.");
  await expect(page.getByRole("heading", { name: t.saved, exact: true })).toBeVisible();
  await expect(page.getByText(t.pending(1), { exact: true })).toBeVisible();
  const [stored] = await rows(page);
  if (!stored) throw new Error("Missing offline fixture");
  expect(stored.id).toMatch(/^[0-9a-f-]{14}7/);
  await page.reload();
  await expect(page.getByText(t.pending(1), { exact: true })).toBeVisible();
  await audit(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.evaluate(() => {
    document.documentElement.style.fontSize = "200%";
  });
  await page.getByText(t.pending(1), { exact: true }).click();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.screenshot({ path: "test-results/offline-pending-mobile.png", fullPage: true });
  let deliveries = 0;
  await page.route("**/api/sync/push", async (route) => {
    deliveries++;
    if (deliveries === 1) {
      expect((await route.fetch()).status()).toBe(200);
      await route.abort();
    } else await route.continue();
  });
  await context.setOffline(false);
  await expect(page.getByText(t.sent, { exact: true })).toBeVisible({ timeout: 30000 });
  expect(deliveries).toBeGreaterThanOrEqual(2);
  const delivered = (await rows(page)).find((row) => row.id === stored.id);
  expect(delivered).toMatchObject({ status: "synced", data: null, bytes: 0 });
  const detail = await page.request.get(`/api/occurrences/${stored.id}`);
  expect(detail.status()).toBe(200);
  await page.getByRole("button", { name: ptBR.logout, exact: true }).click();
  await expect(page.getByRole("heading", { name: ptBR.loginTitle, exact: true })).toBeVisible();
  await login(page, "coordination@demo.example");
  await page.goto(`/ocorrencias/${stored.id}`);
  await expect(
    page.getByText("Relato fictício guardado sem conexão.", { exact: true }),
  ).toBeVisible();
  const list = await page.request.get(`/api/occurrences?studentId=${student.id}`);
  expect(
    (await list.json()).items.filter((item: { id: string }) => item.id === stored.id),
  ).toHaveLength(1);
});

test("an offline certificate keeps its compressed photo and uploads privately after reconnecting", async ({
  page,
  context,
}) => {
  test.setTimeout(90000);
  await login(page, "direction@demo.example");
  await page.goto("/atestados");
  await page.getByText(c.settings, { exact: true }).click();
  await page.getByLabel(c.enable, { exact: true }).check();
  await page.getByRole("button", { name: c.saveSettings, exact: true }).click();
  await expect(page.getByText(c.settingsSaved, { exact: true })).toBeVisible();
  await page.getByRole("button", { name: ptBR.logout, exact: true }).click();
  await expect(page.getByRole("heading", { name: ptBR.loginTitle, exact: true })).toBeVisible();
  try {
    await prepared(page, "coordination@demo.example");
    const student = await searchFixture(page);
    await context.setOffline(true);
    await page.getByRole("link", { name: ptBR.tiles.certificates, exact: true }).click();
    await page.getByRole("link", { name: c.new, exact: true }).click();
    await page.getByLabel(o.searchName, { exact: true }).fill(student.fullName);
    await page
      .getByRole("button", { name: `${student.fullName} · ${student.className}`, exact: true })
      .click();
    await page.getByRole("button", { name: c.choose, exact: true }).click();
    await page.getByRole("button", { name: c.twoDays, exact: true }).click();
    await page.getByRole("button", { name: c.choose, exact: true }).click();
    const image = await sharp({
      create: { width: 2200, height: 1200, channels: 3, background: "white" },
    })
      .png()
      .toBuffer();
    await page
      .getByLabel(c.file, { exact: true })
      .setInputFiles({ name: "fixture.png", mimeType: "image/png", buffer: image });
    await page.getByRole("button", { name: c.choose, exact: true }).click();
    await page.getByRole("button", { name: c.save, exact: true }).click();
    await expect(page.getByRole("heading", { name: t.saved, exact: true })).toBeVisible();
    const [stored] = await rows(page);
    if (!stored?.data || !("attachment" in stored.data) || !stored.data.attachment)
      throw new Error("Missing photo fixture");
    const metadata = await sharp(
      Buffer.from(stored.data.attachment.contentBase64, "base64"),
    ).metadata();
    expect(metadata.format).toBe("jpeg");
    expect(metadata.width).toBeLessThanOrEqual(1600);
    expect(metadata.exif).toBeUndefined();
    await context.setOffline(false);
    await expect(page.getByText(t.sent, { exact: true })).toBeVisible({ timeout: 30000 });
    expect((await page.request.get(`/api/certificates/${stored.id}/file`)).status()).toBe(200);
    expect((await rows(page)).find((row) => row.id === stored.id)?.data).toBeNull();
  } finally {
    await context.setOffline(false);
    const login = await page.request.post("/api/auth/login", {
      headers: { "x-csrf-token": "login" },
      data: { email: "direction@demo.example", password: "Demo-escola-2026!" },
    });
    expect(login.status()).toBe(200);
    const csrf = (await login.json()).csrfToken;
    expect(
      (
        await page.request.post("/api/certificates/settings", {
          headers: { "x-csrf-token": csrf },
          data: { attachmentEnabled: false },
        })
      ).status(),
    ).toBe(200);
    await page.request.post("/api/auth/logout", { headers: { "x-csrf-token": csrf }, data: {} });
  }
});

test("logout warns before discarding offline records, clears storage and revokes the server session on reconnect", async ({
  page,
  context,
}) => {
  test.setTimeout(60000);
  await prepared(page);
  const student = await searchFixture(page);
  await context.setOffline(true);
  await record(page, student, "Relato fictício para conferir a saída.");
  await expect(page.getByRole("heading", { name: t.saved, exact: true })).toBeVisible();
  await page.getByRole("button", { name: ptBR.logout, exact: true }).click();
  const dialog = page.getByRole("dialog", { name: t.leaveTitle, exact: true });
  await expect(dialog).toBeVisible();
  await dialog.getByRole("button", { name: ptBR.cancel, exact: true }).click();
  expect((await rows(page)).filter((row) => row.status !== "synced")).toHaveLength(1);
  await page.getByRole("button", { name: ptBR.logout, exact: true }).click();
  await dialog.getByRole("button", { name: t.confirmLeave, exact: true }).click();
  await expect(page.getByRole("heading", { name: ptBR.loginTitle, exact: true })).toBeVisible();
  expect(
    await page.evaluate(async () =>
      (await indexedDB.databases()).some((db) => db.name === "coordenafacil-offline"),
    ),
  ).toBe(false);
  await context.setOffline(false);
  await expect.poll(async () => (await page.request.get("/api/auth/me")).status()).toBe(401);
  await page.reload();
  await expect(page.getByRole("heading", { name: ptBR.loginTitle, exact: true })).toBeVisible();
});

test("shared mode writes no offline database and keeps the draft when saving without connection fails", async ({
  page,
  context,
}) => {
  await page.goto("/");
  await page.getByLabel(ptBR.email, { exact: true }).fill("teacher1@demo.example");
  await page.getByLabel(ptBR.password, { exact: true }).fill("Demo-escola-2026!");
  await page.getByLabel(t.sharedComputer, { exact: true }).check();
  await page.getByRole("button", { name: ptBR.enter, exact: true }).click();
  await expect(page.getByRole("link", { name: ptBR.changePassword, exact: true })).toBeVisible();
  const student = await searchFixture(page);
  await page.getByRole("link", { name: ptBR.tiles.register, exact: true }).click();
  await page.getByLabel(o.searchName, { exact: true }).fill(student.fullName);
  await page
    .getByRole("button", { name: `${student.fullName} · ${student.className}`, exact: true })
    .click();
  await page.getByRole("button", { name: o.next, exact: true }).click();
  await page.getByRole("group", { name: o.type, exact: true }).getByRole("button").first().click();
  await page
    .getByLabel(o.description, { exact: true })
    .fill("Texto fictício que deve permanecer no formulário.");
  await page.getByRole("button", { name: o.next, exact: true }).click();
  await context.setOffline(true);
  await page.getByRole("button", { name: o.save, exact: true }).click();
  await expect(page.getByText(errorMessage("NETWORK"), { exact: true })).toBeVisible();
  await expect(
    page.getByText("Texto fictício que deve permanecer no formulário.", { exact: true }),
  ).toBeVisible();
  expect(
    await page.evaluate(async () =>
      (await indexedDB.databases()).some((db) => db.name === "coordenafacil-offline"),
    ),
  ).toBe(false);
  await audit(page);
});

test("a changed account cookie cannot send the former account's queue", async ({
  page,
  context,
}) => {
  test.setTimeout(60000);
  await prepared(page);
  const student = await searchFixture(page);
  await context.setOffline(true);
  await record(page, student, "Relato fictício exclusivo da primeira conta.");
  await expect(page.getByRole("heading", { name: t.saved, exact: true })).toBeVisible();
  const [stored] = await rows(page);
  if (!stored) throw new Error("Missing offline fixture");
  const other = await page.request.post("/api/auth/login", {
    headers: { "x-csrf-token": "login" },
    data: { email: "coordination@demo.example", password: "Demo-escola-2026!" },
  });
  expect(other.status()).toBe(200);
  await context.setOffline(false);
  await expect(page.getByRole("heading", { name: ptBR.loginTitle, exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByText(t.ready, { exact: true })).toBeVisible();
  expect(await rows(page)).toHaveLength(0);
  expect((await page.request.get(`/api/occurrences/${stored.id}`)).status()).toBe(404);
});
