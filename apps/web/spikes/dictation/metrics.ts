export function words(text: string): string[] {
  return (
    text
      .normalize("NFC")
      .toLocaleLowerCase("pt-BR")
      .match(/[\p{L}\p{N}]+/gu) ?? []
  );
}

export function wordError(reference: string, hypothesis: string) {
  const expected = words(reference),
    actual = words(hypothesis);
  if (!expected.length) throw new Error("EMPTY_REFERENCE");
  let previous = Array.from({ length: actual.length + 1 }, (_, i) => i);
  for (let i = 1; i <= expected.length; i++) {
    const current = [i];
    for (let j = 1; j <= actual.length; j++) {
      current[j] = Math.min(
        (previous[j] ?? 0) + 1,
        (current[j - 1] ?? 0) + 1,
        (previous[j - 1] ?? 0) + (expected[i - 1] === actual[j - 1] ? 0 : 1),
      );
    }
    previous = current;
  }
  const errors = previous[actual.length] ?? 0;
  return { errors, referenceWords: expected.length, wer: errors / expected.length };
}

export interface SampleMetric {
  id: string;
  audioSeconds: number;
  elapsedMs: number;
  errors: number;
  referenceWords: number;
}
export function summarize(rows: SampleMetric[]) {
  if (!rows.length) return null;
  const errors = rows.reduce((n, r) => n + r.errors, 0),
    referenceWords = rows.reduce((n, r) => n + r.referenceWords, 0),
    elapsedMs = rows.reduce((n, r) => n + r.elapsedMs, 0),
    audioSeconds = rows.reduce((n, r) => n + r.audioSeconds, 0);
  return {
    wer: errors / referenceWords,
    errors,
    referenceWords,
    realTimeFactor: elapsedMs / (1000 * audioSeconds),
    maxWaitMs: Math.max(...rows.map((r) => r.elapsedMs)),
  };
}
