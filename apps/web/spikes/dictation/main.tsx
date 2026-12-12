import { useState } from "react";
import { createRoot } from "react-dom/client";
import { ptBR } from "../../src/strings/pt-BR.ts";
import { decodeAudio } from "./audio.ts";
import { BenchmarkClient } from "./client.ts";
import { cacheName, candidates, corpusSchema, criteria } from "./contracts.ts";
import { type SampleMetric, summarize, wordError } from "./metrics.ts";

const t = ptBR.dictationSpike;
type Review = "not_reviewed" | "clear" | "changed";
interface Report {
  protocol: typeof criteria;
  library: "4.3.2";
  model: (typeof candidates)[number];
  device: "computer" | "phone";
  browser: string;
  startedAt: string;
  backend: "wasm-q8-single-thread-pt-16000";
  completed: boolean;
  outcome: "completed" | "canceled" | "failed";
  loadMs: number | null;
  artifactBytes: number | null;
  filesMeasured: number;
  cachedFilesBefore: number | null;
  observedJsHeapBytes: number | null;
  samples: SampleMetric[];
  criticalReview: Review;
}
function heap() {
  const p = performance as Performance & { memory?: { usedJSHeapSize: number } };
  return p.memory?.usedJSHeapSize ?? null;
}
async function cachedFiles(model: (typeof candidates)[number]) {
  if (typeof caches === "undefined") return null;
  try {
    const keys = await (await caches.open(cacheName)).keys();
    return keys.filter((k) => k.url.includes(`/${model.model}/resolve/${model.revision}/`)).length;
  } catch {
    return null;
  }
}
function numericPass(report: Report) {
  const summary = summarize(report.samples);
  return (
    report.completed &&
    report.samples.length === criteria.samples &&
    summary !== null &&
    summary.wer <= criteria.maxWer &&
    summary.realTimeFactor <= criteria.maxRealTimeFactor &&
    summary.maxWaitMs <= criteria.maxWaitMs &&
    report.loadMs !== null &&
    report.loadMs <= criteria.maxColdLoadMs &&
    report.artifactBytes !== null &&
    report.artifactBytes <= criteria.maxArtifactBytes
  );
}
const number = (value: number | null, digits = 2) =>
  value === null ? t.unavailable : value.toLocaleString("pt-BR", { maximumFractionDigits: digits });
function App() {
  const [reference, setReference] = useState<File>(),
    [files, setFiles] = useState<File[]>([]),
    [model, setModel] = useState<(typeof candidates)[number]["id"]>("tiny"),
    [device, setDevice] = useState<Report["device"]>("computer"),
    [runner, setRunner] = useState<BenchmarkClient>(),
    [busy, setBusy] = useState(false),
    [status, setStatus] = useState<string>(t.ready),
    [bytes, setBytes] = useState(0),
    [reports, setReports] = useState<Report[]>([]),
    [previews, setPreviews] = useState<{ id: string; reference: string; text: string }[]>([]);

  async function run() {
    if (busy) return;
    setBusy(true);
    let client: BenchmarkClient | undefined;
    let report: Report | undefined;
    try {
      if (!reference || reference.size > 64 * 1024) throw new Error("INVALID_CORPUS");
      const parsed = corpusSchema.safeParse(JSON.parse(await reference.text()));
      if (!parsed.success) throw new Error("INVALID_CORPUS");
      const corpus = parsed.data;
      const byName = new Map(files.map((f) => [f.name, f]));
      if (byName.size !== files.length || corpus.samples.some((s) => !byName.has(s.file)))
        throw new Error("INVALID_CORPUS");
      const candidate = candidates.find((c) => c.id === model);
      if (!candidate) throw new Error("INVALID_CORPUS");
      report = {
        protocol: criteria,
        library: "4.3.2",
        model: candidate,
        device,
        browser: navigator.userAgent,
        startedAt: new Date().toISOString(),
        backend: "wasm-q8-single-thread-pt-16000",
        completed: false,
        outcome: "failed",
        loadMs: null,
        artifactBytes: null,
        filesMeasured: 0,
        cachedFilesBefore: await cachedFiles(candidate),
        observedJsHeapBytes: heap(),
        samples: [],
        criticalReview: "not_reviewed",
      };
      setPreviews([]);
      setBytes(0);
      setStatus(t.loading);
      client = new BenchmarkClient(setBytes);
      setRunner(client);
      const ready = await client.call({ kind: "load", model });
      if (ready.kind !== "ready") throw new Error("INVALID_RESPONSE");
      report.loadMs = ready.loadMs;
      report.artifactBytes = ready.filesMeasured ? ready.artifactBytes : null;
      report.filesMeasured = ready.filesMeasured;
      setStatus(t.running);
      for (const sample of corpus.samples) {
        const file = byName.get(sample.file);
        if (!file) throw new Error("INVALID_CORPUS");
        const audio = await decodeAudio(file);
        const audioSeconds = audio.length / 16000;
        const result = await client.call({ kind: "transcribe", audio });
        if (result.kind !== "result") throw new Error("INVALID_RESPONSE");
        const { errors, referenceWords } = wordError(sample.reference, result.text);
        report.samples.push({
          id: sample.id,
          audioSeconds,
          elapsedMs: result.elapsedMs,
          errors,
          referenceWords,
        });
        const observed = heap();
        if (observed !== null)
          report.observedJsHeapBytes = Math.max(report.observedJsHeapBytes ?? 0, observed);
        setPreviews((p) => [
          ...p,
          { id: sample.id, reference: sample.reference, text: result.text },
        ]);
      }
      report.completed = true;
      report.outcome = "completed";
      setStatus(t.done);
    } catch (error) {
      const canceled = error instanceof Error && error.message === "CANCELED";
      if (report) report.outcome = canceled ? "canceled" : "failed";
      setStatus(canceled ? t.canceled : report ? t.failed : t.invalidCorpus);
    } finally {
      client?.cancel();
      setRunner(undefined);
      if (report) {
        const finished = report;
        setReports((r) => [...r, finished]);
      }
      setBusy(false);
    }
  }
  function download() {
    const url = URL.createObjectURL(
      new Blob([JSON.stringify({ version: 1, reports }, null, 2)], { type: "application/json" }),
    );
    const link = document.createElement("a");
    link.href = url;
    link.download = "dictation-results.json";
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  return (
    <main>
      <h1>{t.title}</h1>
      <p>{t.intro}</p>
      <p>{t.writing}</p>
      <section aria-label={t.criteria}>
        <p>{t.criteria}</p>
      </section>
      <label>
        {t.device}
        <select
          value={device}
          disabled={busy}
          onChange={(e) => setDevice(e.target.value === "phone" ? "phone" : "computer")}
        >
          <option value="computer">{t.computer}</option>
          <option value="phone">{t.phone}</option>
        </select>
      </label>
      <label>
        {t.corpus}
        <input
          type="file"
          accept=".json,application/json"
          disabled={busy}
          onChange={(e) => setReference(e.target.files?.[0])}
        />
      </label>
      <label>
        {t.audio}
        <input
          type="file"
          accept="audio/*"
          multiple
          disabled={busy}
          onChange={(e) => setFiles(Array.from(e.target.files ?? []))}
        />
      </label>
      <label>
        {t.model}
        <select
          value={model}
          disabled={busy}
          onChange={(e) => {
            const selected = candidates.find((c) => c.id === e.target.value);
            if (selected) setModel(selected.id);
          }}
        >
          {candidates.map((c) => (
            <option key={c.id} value={c.id}>
              {c.id}
            </option>
          ))}
        </select>
      </label>
      <button
        type="button"
        disabled={busy || !reference || !files.length}
        onClick={() => void run()}
      >
        {t.run}
      </button>
      {busy && (
        <button type="button" disabled={!runner} onClick={() => runner?.cancel()}>
          {t.cancel}
        </button>
      )}
      <p role="status">{status}</p>
      {busy && (
        <p>
          {t.bytes}: {number(bytes, 0)}
        </p>
      )}
      {typeof caches === "undefined" && <p>{t.cacheUnavailable}</p>}
      <button
        type="button"
        disabled={busy}
        onClick={() => {
          if (typeof caches === "undefined") {
            setStatus(t.cacheUnavailable);
            return;
          }
          void caches
            .delete(cacheName)
            .then(() => setStatus(t.cacheCleared))
            .catch(() => setStatus(t.cacheUnavailable));
        }}
      >
        {t.clear}
      </button>
      <button type="button" disabled={busy || !reports.length} onClick={download}>
        {t.export}
      </button>
      {reports.map((r, index) => {
        const summary = summarize(r.samples);
        return (
          <section key={r.startedAt} aria-label={`${r.model.id} ${index + 1}`}>
            <h2>
              {r.model.id} — {r.device === "phone" ? t.phone : t.computer}
            </h2>
            <p>{!r.completed ? t.partial : numericPass(r) ? t.numericalPass : t.numericalFail}</p>
            <div className="metrics">
              {[
                [t.load, number(r.loadMs === null ? null : r.loadMs / 1000)],
                [t.bytes, number(r.artifactBytes, 0)],
                [t.cached, number(r.cachedFilesBefore, 0)],
                [t.memory, number(r.observedJsHeapBytes, 0)],
                [t.wer, summary ? `${number(summary.wer * 100)}%` : t.unavailable],
                [t.factor, number(summary?.realTimeFactor ?? null)],
              ].map(([label, value]) => (
                <dl key={label}>
                  <dt>{label}</dt>
                  <dd>{value}</dd>
                </dl>
              ))}
            </div>
            <label>
              {t.review}
              <select
                value={r.criticalReview}
                disabled={busy || index !== reports.length - 1}
                onChange={(e) => {
                  const value = e.target.value;
                  if (value === "clear" || value === "changed" || value === "not_reviewed")
                    setReports((list) =>
                      list.map((row, i) => (i === index ? { ...row, criticalReview: value } : row)),
                    );
                }}
              >
                <option value="not_reviewed">{t.notReviewed}</option>
                <option value="clear">{t.clearFacts}</option>
                <option value="changed">{t.changedFacts}</option>
              </select>
            </label>
            {r.samples.map((s) => (
              <article key={s.id}>
                <strong>
                  {t.sample} {s.id}
                </strong>
                <p>
                  {t.duration}: {number(s.audioSeconds)} · {t.elapsed}: {number(s.elapsedMs / 1000)}{" "}
                  · {t.wer}: {number((s.errors / s.referenceWords) * 100)}%
                </p>
              </article>
            ))}
          </section>
        );
      })}
      {previews.length > 0 && (
        <details>
          <summary>{t.previews}</summary>
          {previews.map((p) => (
            <article key={p.id}>
              <h3>
                {t.sample} {p.id}
              </h3>
              <strong>{t.reference}</strong>
              <pre>{p.reference}</pre>
              <strong>{t.transcript}</strong>
              <pre>{p.text}</pre>
            </article>
          ))}
        </details>
      )}
    </main>
  );
}
const root = document.getElementById("root");
if (!root) throw new Error("MISSING_ROOT");
createRoot(root).render(<App />);
