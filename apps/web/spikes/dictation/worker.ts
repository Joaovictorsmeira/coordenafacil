import { z } from "zod";
import { candidates, commandSchema, type Response } from "./contracts.ts";
import type { Transcriber } from "./inference.ts";
import { allowedDownload } from "./network.ts";

const port = globalThis as unknown as {
  postMessage: (response: Response) => void;
  onmessage: ((event: MessageEvent<unknown>) => void) | null;
};
const nativeFetch = globalThis.fetch.bind(globalThis);
globalThis.fetch = (input, init) => {
  if (!allowedDownload(input, init)) return Promise.reject(new Error("NETWORK_BLOCKED"));
  return nativeFetch(input, { ...init, credentials: "omit", referrerPolicy: "no-referrer" });
};
let engine: Transcriber | undefined;
let busy = false;
port.onmessage = async (event) => {
  const parsed = commandSchema.safeParse(event.data);
  if (!parsed.success || busy) return;
  const request = parsed.data;
  busy = true;
  try {
    if (request.kind === "load") {
      if (engine) throw new Error("ALREADY_LOADED");
      const candidate = candidates.find((c) => c.id === request.model);
      if (!candidate) throw new Error("INVALID_MODEL");
      const sizes = new Map<string, number>();
      const progressSchema = z.object({
        file: z.string(),
        total: z.number().finite().nonnegative().optional(),
        loaded: z.number().finite().nonnegative().optional(),
      });
      const bytes = () => [...sizes.values()].reduce((a, b) => a + b, 0);
      const start = performance.now();
      const { createTranscriber } = await import("./inference.ts");
      engine = await createTranscriber(candidate, (value: unknown) => {
        const p = progressSchema.safeParse(value);
        if (!p.success) return;
        const n = p.data.total ?? p.data.loaded;
        if (n !== undefined) sizes.set(p.data.file, Math.max(sizes.get(p.data.file) ?? 0, n));
        port.postMessage({ kind: "progress", id: request.id, bytes: bytes() });
      });
      port.postMessage({
        kind: "ready",
        id: request.id,
        loadMs: performance.now() - start,
        artifactBytes: bytes(),
        filesMeasured: sizes.size,
      });
    } else {
      if (!engine || request.audio.length < 16000 || request.audio.length > 30 * 16000)
        throw new Error("INVALID_AUDIO");
      if (!request.audio.every(Number.isFinite)) throw new Error("INVALID_AUDIO");
      const start = performance.now();
      const text = await engine.transcribe(request.audio);
      port.postMessage({
        kind: "result",
        id: request.id,
        text,
        elapsedMs: performance.now() - start,
      });
    }
  } catch {
    port.postMessage({ kind: "error", id: request.id, code: "ENGINE_FAILED" });
  } finally {
    busy = false;
  }
};
