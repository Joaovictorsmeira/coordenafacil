import AxeBuilder from "@axe-core/playwright";
import { expect, type Page } from "@playwright/test";
import { ptBR } from "../apps/web/src/strings/pt-BR.ts";
import { test } from "./fixtures.ts";
import { login } from "./flows/occurrence-case.ts";

const t = ptBR.occurrenceAssistant,
  o = ptBR.occurrences;
test.use({
  permissions: ["microphone"],
  launchOptions: { args: ["--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream"] },
});
async function leave(page: Page) {
  const button = page.getByRole("button", { name: ptBR.logout, exact: true });
  await expect
    .poll(
      async () =>
        (await button.isVisible()) ||
        (await page.getByRole("heading", { name: ptBR.loginTitle, exact: true }).isVisible()),
    )
    .toBe(true);
  if (await button.isVisible()) await button.click();
  await expect(page.getByRole("heading", { name: ptBR.loginTitle, exact: true })).toBeVisible();
}
async function form(page: Page) {
  const lookup = await (await page.request.get("/api/students/lookup")).json();
  const options = await (await page.request.get("/api/occurrences/options")).json();
  const student = lookup.students[0];
  await page.goto("/ocorrencias/nova");
  await page.getByLabel(o.searchName, { exact: true }).fill(student.fullName);
  await page
    .getByRole("button", { name: `${student.fullName} · ${student.className}`, exact: true })
    .click();
  await page.getByRole("button", { name: o.next, exact: true }).click();
  await page.getByRole("button", { name: options.types[0].name, exact: true }).click();
  await expect(page.getByLabel(o.description, { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: t.improve, exact: true })).toHaveCount(0);
}
test.beforeEach(async ({ page }) => {
  await login(page, "direction@demo.example");
  await page.goto("/ocorrencias");
  await expect(page.getByRole("checkbox", { name: t.enable, exact: true })).not.toBeChecked();
  await page.getByRole("checkbox", { name: t.enable, exact: true }).click();
  await expect(page.getByRole("checkbox", { name: t.enable, exact: true })).toBeChecked();
  await expect
    .poll(
      async () =>
        (await (await page.request.get("/api/occurrence-assistant/options")).json()).available,
    )
    .toBe(true);
  await leave(page);
  await login(page);
  await form(page);
});
test.afterEach(async ({ page }) => {
  await page.goto("/");
  await leave(page);
  await login(page, "direction@demo.example");
  const session = await (await page.request.get("/api/auth/me")).json();
  expect(
    (
      await page.request.post("/api/occurrence-assistant/settings", {
        headers: { "x-csrf-token": session.csrfToken },
        data: { enabled: false },
      })
    ).status(),
  ).toBe(200);
});
test("records directly, appends editable speech, reviews writing and saves only the chosen text", async ({
  page,
}) => {
  const requests: { url: string; body: string | null }[] = [];
  page.on("request", (r) => requests.push({ url: r.url(), body: r.postData() }));
  const tools = page.getByRole("region", { name: t.title, exact: true });
  await expect(tools.getByRole("heading")).toHaveCount(0);
  await expect(tools.getByRole("button")).toHaveCount(1);
  await tools.screenshot({ path: "test-results/occurrence-description-desktop.png" });
  const description = page.getByLabel(o.description, { exact: true });
  await description.fill("Relato inicial fictício.");
  await page.getByRole("button", { name: t.start, exact: true }).click();
  await expect(
    page.getByRole("region", { name: t.title, exact: true }).getByRole("status"),
  ).toHaveText(t.recording(2));
  await expect(page.getByRole("button", { name: o.next, exact: true })).toBeDisabled();
  expect(requests.some((r) => r.url.endsWith("/transcribe"))).toBe(false);
  await page.getByRole("button", { name: t.stop, exact: true }).click();
  const original = "Relato inicial fictício.\nO aluno fictício chegou atrasado à aula.";
  await expect(description).toHaveValue(original);
  await page.getByRole("button", { name: t.improve, exact: true }).click();
  const suggestion = page.getByLabel(t.suggestion, { exact: true });
  await expect(page.getByRole("dialog", { name: t.reviewTitle, exact: true })).toBeVisible();
  await expect(suggestion).toBeVisible();
  await expect(description).toHaveValue(original);
  await suggestion.fill(`${original}\nRegistro conferido.`);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.evaluate(() => {
    document.documentElement.style.fontSize = "36px";
  });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await expect(
    page.getByRole("dialog").getByRole("button", { name: t.apply, exact: true }),
  ).toBeInViewport({ ratio: 1 });
  await expect(
    page.getByRole("dialog").getByRole("button", { name: t.keepOriginal, exact: true }),
  ).toBeInViewport({ ratio: 1 });
  expect(
    (await new AxeBuilder({ page }).analyze()).violations.filter(
      (v) => v.impact === "serious" || v.impact === "critical",
    ),
  ).toEqual([]);
  await page.screenshot({ path: "test-results/occurrence-assistant-mobile.png", fullPage: true });
  await page
    .getByRole("dialog", { name: t.reviewTitle, exact: true })
    .screenshot({ path: "test-results/occurrence-review-mobile.png" });
  await page.getByRole("button", { name: t.apply, exact: true }).click();
  await expect(description).toHaveValue(`${original}\nRegistro conferido.`);
  await expect(description).toBeFocused();
  await page.getByRole("button", { name: o.next, exact: true }).click();
  await page.getByRole("button", { name: o.save, exact: true }).click();
  await expect(page.getByRole("heading", { name: o.saved, exact: true })).toBeVisible();
  const create = requests.find((r) => r.url.endsWith("/api/occurrences") && r.body);
  expect(create?.body).not.toContain("audioBase64");
  expect(JSON.parse(create?.body ?? "{}").description).toBe(`${original}\nRegistro conferido.`);
  expect(requests.some((r) => new URL(r.url).hostname === "api.groq.com")).toBe(false);
  expect(
    requests.every((r) => !r.url.includes("audioBase64") && !r.url.includes("Relato%20")),
  ).toBe(true);
});
test("late suggestions and provider limits preserve the user's current writing", async ({
  page,
}) => {
  const description = page.getByLabel(o.description, { exact: true });
  await description.fill("Relato fictício original.");
  let release = () => {};
  const pending = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route("**/api/occurrence-assistant/improve", async (route) => {
    await pending;
    await route.fulfill({ json: { text: "Sugestão fictícia antiga." } });
  });
  await page.getByRole("button", { name: t.improve, exact: true }).click();
  await expect(page.getByText(t.improving, { exact: true })).toBeVisible();
  await description.fill("Relato fictício com informação nova.");
  release();
  await expect(page.getByText(t.sourceChanged, { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: t.apply, exact: true })).toBeDisabled();
  await page.getByRole("button", { name: t.keepOriginal, exact: true }).click();
  await expect(description).toHaveValue("Relato fictício com informação nova.");
  await page.unroute("**/api/occurrence-assistant/improve");
  await page.route("**/api/occurrence-assistant/improve", (route) =>
    route.fulfill({ status: 429, json: { code: "AI_LIMIT_REACHED", message: "AI_LIMIT_REACHED" } }),
  );
  await page.getByRole("button", { name: t.improve, exact: true }).click();
  await expect(page.getByText(ptBR.errors.AI_LIMIT_REACHED, { exact: true })).toBeVisible();
  await expect(description).toHaveValue("Relato fictício com informação nova.");
  await expect(page.getByRole("button", { name: o.next, exact: true })).toBeEnabled();
});

test("compact tools reveal after writing and Escape closes the review without changing the original", async ({
  page,
}) => {
  const tools = page.getByRole("region", { name: t.title, exact: true });
  await expect(tools.getByRole("button", { name: t.start, exact: true })).toBeVisible();
  await expect(tools.getByRole("button", { name: t.improve, exact: true })).toHaveCount(0);
  await page.setViewportSize({ width: 390, height: 844 });
  await tools.screenshot({ path: "test-results/occurrence-description-mobile.png" });
  const description = page.getByLabel(o.description, { exact: true });
  const original = "o aluno ficticio nao saiu da sala";
  await description.fill(original);
  await expect(page.getByRole("button", { name: t.improve, exact: true })).toBeVisible();
  await page.getByRole("button", { name: t.improve, exact: true }).focus();
  await page.keyboard.press("Enter");
  const dialog = page.getByRole("dialog", { name: t.reviewTitle, exact: true });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByLabel(t.suggestion, { exact: true })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(dialog).not.toBeVisible();
  await expect(description).toHaveValue(original);
  await expect(description).toBeFocused();
  await page.getByRole("button", { name: t.improve, exact: true }).click();
  await expect(dialog).toBeVisible();
  await dialog.getByRole("button", { name: t.keepOriginal, exact: true }).click();
  await expect(dialog).not.toBeVisible();
  await expect(description).toHaveValue(original);
  await expect(description).toBeFocused();
});
test("cancel and leaving the step release microphone tracks without sending audio", async ({
  page,
}) => {
  await page.evaluate(() => {
    const original = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
    const state = window as unknown as { capturedStreams: MediaStream[] };
    state.capturedStreams = [];
    navigator.mediaDevices.getUserMedia = async (constraints) => {
      const stream = await original(constraints);
      state.capturedStreams.push(stream);
      return stream;
    };
  });
  let sent = 0;
  page.on("request", (r) => {
    if (r.url().endsWith("/transcribe")) sent++;
  });
  await page.getByRole("button", { name: t.start, exact: true }).click();
  await expect(
    page.getByRole("region", { name: t.title, exact: true }).getByRole("status"),
  ).toHaveText(t.recording(1));
  await page.getByRole("button", { name: t.cancel, exact: true }).click();
  expect(
    await page.evaluate(() =>
      (window as unknown as { capturedStreams: MediaStream[] }).capturedStreams.every((s) =>
        s.getTracks().every((t) => t.readyState === "ended"),
      ),
    ),
  ).toBe(true);
  await page.getByRole("button", { name: t.start, exact: true }).click();
  await expect(
    page.getByRole("region", { name: t.title, exact: true }).getByRole("status"),
  ).toHaveText(t.recording(1));
  await page.getByRole("link", { name: ptBR.home, exact: true }).click();
  await expect(page.getByRole("region", { name: t.title, exact: true })).toHaveCount(0);
  await expect
    .poll(async () =>
      page.evaluate(() =>
        (window as unknown as { capturedStreams: MediaStream[] }).capturedStreams.every((s) =>
          s.getTracks().every((track) => track.readyState === "ended"),
        ),
      ),
    )
    .toBe(true);
  expect(sent).toBe(0);
});
test("permission denial and unsupported recording keep typing and writing assistance usable", async ({
  page,
}) => {
  await page.evaluate(() => {
    navigator.mediaDevices.getUserMedia = async () => {
      throw new DOMException("fixture", "NotAllowedError");
    };
  });
  const description = page.getByLabel(o.description, { exact: true });
  await description.fill("o aluno ficticio nao saiu da sala");
  await page.getByRole("button", { name: t.start, exact: true }).click();
  await expect(page.getByText(ptBR.errors.MICROPHONE_DENIED, { exact: true })).toBeVisible();
  await expect(description).toHaveValue("o aluno ficticio nao saiu da sala");
  await page.addInitScript(() => {
    Object.defineProperty(window, "MediaRecorder", { value: undefined });
  });
  await form(page);
  await expect(page.getByRole("button", { name: t.start, exact: true })).toHaveCount(0);
  await expect(page.getByText(t.unsupported, { exact: true })).toBeVisible();
  await description.fill("o aluno ficticio nao saiu da sala");
  await page.getByRole("button", { name: t.improve, exact: true }).click();
  await expect(page.getByLabel(t.suggestion, { exact: true })).toHaveValue(
    "O aluno fictício não saiu da sala.",
  );
});
