import { describe, expect, it } from "vitest";
import { corpusSchema } from "./contracts.ts";
import { summarize, wordError } from "./metrics.ts";
import { allowedDownload } from "./network.ts";

describe("word error rate in Portuguese", () => {
  it.each([
    ["O aluno chegou.", "o aluno chegou!", 0, 3],
    ["A avó chegou", "A avo chegou", 1, 3],
    ["O aluno não saiu", "O aluno saiu", 1, 4],
    ["O aluno chegou", "O aluno não chegou hoje", 2, 3],
    ["O aluno chegou", "O professor chegou", 1, 3],
    ["O aluno chegou", "", 3, 3],
    ["sim", "não saiu da sala", 4, 1],
    ["avó", "avo\u0301", 0, 1],
  ])(
    "counts word edits independently of punctuation: %s",
    (reference, hypothesis, errors, count) => {
      expect(wordError(reference, hypothesis)).toEqual({
        errors,
        referenceWords: count,
        wer: errors / count,
      });
    },
  );
  it("rejects a reference without words instead of reporting a perfect score", () => {
    expect(() => wordError("...", "algo")).toThrow("EMPTY_REFERENCE");
  });
  it("weights corpus errors by reference words and processing by audio duration", () => {
    expect(
      summarize([
        { id: "01", audioSeconds: 2, elapsedMs: 1000, errors: 1, referenceWords: 2 },
        { id: "02", audioSeconds: 8, elapsedMs: 5000, errors: 1, referenceWords: 8 },
      ]),
    ).toEqual({ errors: 2, referenceWords: 10, wer: 0.2, realTimeFactor: 0.6, maxWaitMs: 5000 });
    expect(summarize([])).toBeNull();
  });
});
describe("local fictitious corpus boundary", () => {
  const sample = { id: "01", file: "01.wav", reference: "O aluno chegou." };
  it("accepts numbered local clips", () => {
    expect(corpusSchema.parse({ version: 1, samples: [sample] }).samples).toHaveLength(1);
  });
  it.each([
    [{ ...sample, file: "https://example.com/01.wav" }],
    [{ ...sample, file: "../01.wav" }],
    [{ ...sample, file: "nome-de-aluno.wav" }],
    [{ ...sample, id: "02" }],
    [sample, sample],
    [{ ...sample, reference: "..." }],
    [{ ...sample, extra: "unrecognized" }],
  ])("rejects paths, duplicate ids and invalid references", (...samples) => {
    expect(corpusSchema.safeParse({ version: 1, samples }).success).toBe(false);
  });
});
describe("download-only worker network boundary", () => {
  it("permits model and runtime GET requests without credentials or query data", () => {
    expect(
      allowedDownload(
        "https://huggingface.co/onnx-community/whisper-tiny/resolve/hash/config.json",
      ),
    ).toBe(true);
    expect(allowedDownload("https://cdn.jsdelivr.net/npm/onnxruntime-web/file.wasm")).toBe(true);
  });
  it.each([
    ["https://huggingface.co/model", { method: "POST", body: "audio" }],
    ["https://huggingface.co/model?text=relato", undefined],
    ["https://huggingface.co.evil.example/model", undefined],
    ["http://huggingface.co/model", undefined],
    ["https://user:password@huggingface.co/model", undefined],
    ["https://example.com/audio", undefined],
  ])("blocks upload or unexpected request %s", (url, init) => {
    expect(allowedDownload(url, init)).toBe(false);
  });
  it("also blocks bodies carried by a Request object", () => {
    expect(
      allowedDownload(
        new Request("https://huggingface.co/model", {
          method: "POST",
          body: new Uint8Array([1, 2]),
        }),
      ),
    ).toBe(false);
  });
});
