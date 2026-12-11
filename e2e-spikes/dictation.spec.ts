import AxeBuilder from "@axe-core/playwright";
import { expect, type Page, test } from "@playwright/test";
import { ptBR } from "../apps/web/src/strings/pt-BR.ts";

const t = ptBR.dictationSpike;
function wav() {
  const b = Buffer.alloc(44 + 32000);
  b.write("RIFF", 0);
  b.writeUInt32LE(b.length - 8, 4);
  b.write("WAVEfmt ", 8);
  b.writeUInt32LE(16, 16);
  b.writeUInt16LE(1, 20);
  b.writeUInt16LE(1, 22);
  b.writeUInt32LE(16000, 24);
  b.writeUInt32LE(32000, 28);
  b.writeUInt16LE(2, 32);
  b.writeUInt16LE(16, 34);
  b.write("data", 36);
  b.writeUInt32LE(32000, 40);
  return b;
}
async function files(page: Page, reference = "O aluno não saiu.") {
  await page.getByLabel(t.corpus, { exact: true }).setInputFiles({
    name: "references.json",
    mimeType: "application/json",
    buffer: Buffer.from(
      JSON.stringify({ version: 1, samples: [{ id: "01", file: "01.wav", reference }] }),
    ),
  });
  await page
    .getByLabel(t.audio, { exact: true })
    .setInputFiles({ name: "01.wav", mimeType: "audio/wav", buffer: wav() });
}
const fake = `export async function createTranscriber(candidate, progress) {
  progress({file: "weights.onnx", loaded: 100, total: 100});
  return { async transcribe(audio) {
    if (!(audio instanceof Float32Array) || audio.length !== 16000) throw new Error("INVALID_AUDIO");
    return "O aluno não saiu.";
  }};
}`;
async function engine(page: Page, script = fake) {
  // Replace only inference; the real worker, network boundary, audio decoding and metrics still run.
  await page
    .context()
    .route("**/inference.ts", (route) =>
      route.fulfill({ contentType: "application/javascript", body: script }),
    );
}
test("runs locally, computes errors and exports only metrics without reference or audio", async ({
  page,
}) => {
  const requests: { method: string; url: string; body: string | null }[] = [];
  page.on("request", (r) =>
    requests.push({ method: r.method(), url: r.url(), body: r.postData() }),
  );
  await engine(page);
  await page.goto("/");
  await files(page);
  await page.getByRole("button", { name: t.run, exact: true }).click();
  await expect(page.getByRole("status")).toHaveText(t.done);
  await expect(page.getByText(t.numericalFail, { exact: true })).toBeVisible(); // One clip is not a twenty-clip evaluation.
  await page.getByRole("combobox", { name: t.review, exact: true }).selectOption("clear");
  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: t.export, exact: true }).click();
  const stream = await (await downloadPromise).createReadStream();
  const chunks: Buffer[] = [];
  for await (const chunk of stream) chunks.push(Buffer.from(chunk));
  const exported = Buffer.concat(chunks).toString("utf8");
  const report = JSON.parse(exported).reports[0];
  expect(report.completed).toBe(true);
  expect(report.artifactBytes).toBe(100);
  expect(report.criticalReview).toBe("clear");
  expect(report.samples).toEqual([
    { id: "01", audioSeconds: 1, elapsedMs: expect.any(Number), errors: 0, referenceWords: 4 },
  ]);
  expect(exported).not.toContain("O aluno");
  expect(exported).not.toContain("01.wav");
  expect(exported).not.toContain('"audio"');
  expect(
    requests.every(
      (r) => r.method === "GET" && r.body === null && r.url.startsWith("http://127.0.0.1:5175/"),
    ),
  ).toBe(true);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.evaluate(() => {
    document.documentElement.style.fontSize = "36px";
  });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  expect(
    (await new AxeBuilder({ page }).analyze()).violations.filter(
      (v) => v.impact === "serious" || v.impact === "critical",
    ),
  ).toEqual([]);
  await page.screenshot({ path: "test-results/dictation-spike-mobile.png", fullPage: true });
});
test("cancel terminates inference and retains an incomplete result", async ({ page }) => {
  await engine(page, "export async function createTranscriber() { return new Promise(() => {}); }");
  await page.goto("/");
  await files(page);
  await page.getByRole("button", { name: t.run, exact: true }).click();
  await page.getByRole("button", { name: t.cancel, exact: true }).click();
  await expect(page.getByRole("status")).toHaveText(t.canceled);
  await expect(page.getByText(t.partial, { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: t.run, exact: true })).toBeEnabled();
});
test("the real worker blocks an engine trying to upload bytes", async ({ page }) => {
  const uploads: string[] = [];
  page.on("request", (r) => {
    if (r.method() !== "GET") uploads.push(r.url());
  });
  await engine(
    page,
    `export async function createTranscriber() {
    await fetch("https://huggingface.co/audio", { method: "POST", body: new Uint8Array([1,2,3]) });
    throw new Error("SHOULD_NOT_REACH");
  }`,
  );
  await page.goto("/");
  await files(page);
  await page.getByRole("button", { name: t.run, exact: true }).click();
  await expect(page.getByRole("status")).toHaveText(t.failed);
  expect(uploads).toEqual([]);
});
test("rejects a mismatched local corpus before downloading a model", async ({ page }) => {
  await page.goto("/");
  await files(page);
  await page
    .getByLabel(t.audio, { exact: true })
    .setInputFiles({ name: "02.wav", mimeType: "audio/wav", buffer: wav() });
  await page.getByRole("button", { name: t.run, exact: true }).click();
  await expect(page.getByRole("status")).toHaveText(t.invalidCorpus);
});

test("missing cache support does not break the page or the clear control", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.addInitScript(() => {
    Object.defineProperty(window, "caches", { value: undefined });
  });
  await page.goto("/");
  await expect(page.getByText(t.cacheUnavailable, { exact: true })).toBeVisible();
  await page.getByRole("button", { name: t.clear, exact: true }).click();
  await expect(page.getByRole("status")).toHaveText(t.cacheUnavailable);
  expect(errors).toEqual([]);
});
