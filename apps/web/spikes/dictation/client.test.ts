import { afterEach, expect, it, vi } from "vitest";
import { BenchmarkClient } from "./client.ts";

class FakeWorker {
  static current: FakeWorker;
  onmessage: ((event: MessageEvent<unknown>) => void) | undefined;
  onerror: ((event: ErrorEvent) => void) | undefined;
  terminated = false;
  postMessage = vi.fn();
  constructor() {
    FakeWorker.current = this;
  }
  terminate() {
    this.terminated = true;
  }
}
afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});
function client() {
  vi.useFakeTimers();
  vi.stubGlobal("Worker", FakeWorker);
  vi.stubGlobal("window", { setTimeout });
  return new BenchmarkClient(() => {});
}
it("cancels between load and decoded audio without waiting for a dead worker", async () => {
  const c = client();
  const loaded = c.call({ kind: "load", model: "tiny" });
  FakeWorker.current.onmessage?.({
    data: { kind: "ready", id: 1, loadMs: 1, artifactBytes: 1, filesMeasured: 1 },
  } as MessageEvent<unknown>);
  await loaded;
  c.cancel();
  expect(FakeWorker.current.terminated).toBe(true);
  expect(() => c.call({ kind: "transcribe", audio: new Float32Array(16000) })).toThrow("CANCELED");
  expect(vi.getTimerCount()).toBe(0);
});
it("terminates and rejects a timed out load", async () => {
  const c = client();
  const loading = c.call({ kind: "load", model: "tiny" });
  const rejection = expect(loading).rejects.toThrow("TIMEOUT");
  await vi.advanceTimersByTimeAsync(180000);
  await rejection;
  expect(FakeWorker.current.terminated).toBe(true);
  expect(vi.getTimerCount()).toBe(0);
});
