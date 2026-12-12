import { env, pipeline } from "@huggingface/transformers";
import { cacheName, type candidates } from "./contracts.ts";

export interface Transcriber {
  transcribe(audio: Float32Array): Promise<string>;
}
export async function createTranscriber(
  candidate: (typeof candidates)[number],
  progress: (value: unknown) => void,
): Promise<Transcriber> {
  env.allowLocalModels = false;
  env.useBrowserCache = typeof caches !== "undefined";
  env.cacheKey = cacheName;
  if (env.backends.onnx.wasm) {
    env.backends.onnx.wasm.numThreads = 1;
    env.backends.onnx.wasm.proxy = false;
  }
  const transcriber = await pipeline("automatic-speech-recognition", candidate.model, {
    revision: candidate.revision,
    device: "wasm",
    dtype: "q8",
    progress_callback: progress,
  });
  return {
    async transcribe(audio) {
      const output = await transcriber(audio, { language: "portuguese", task: "transcribe" });
      if (Array.isArray(output)) throw new Error("UNEXPECTED_BATCH");
      return output.text;
    },
  };
}
