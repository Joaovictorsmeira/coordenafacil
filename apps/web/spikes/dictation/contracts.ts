import { z } from "zod";

export const candidates = [
  {
    id: "tiny",
    model: "onnx-community/whisper-tiny",
    revision: "ff4177021cc41f7db950912b73ea4fdf7d01d8e7",
  },
  {
    id: "base",
    model: "onnx-community/whisper-base",
    revision: "27a07b4b52b3a4c5886134bb4320e93e1a4bbc7c",
  },
  {
    id: "small",
    model: "onnx-community/whisper-small",
    revision: "36050c46d777d46dc4b5f43f6d90574fc38f8732",
  },
] as const;
export const modelId = z.enum(["tiny", "base", "small"]);
export const sampleSchema = z
  .object({
    id: z.string().regex(/^(0[1-9]|1\d|20)$/),
    file: z.string().regex(/^(0[1-9]|1\d|20)\.(wav|mp3|m4a|ogg|webm)$/i),
    reference: z
      .string()
      .trim()
      .min(1)
      .max(1000)
      .regex(/[\p{L}\p{N}]/u),
  })
  .strict()
  .refine((s) => s.file.slice(0, 2) === s.id);
export const corpusSchema = z
  .object({ version: z.literal(1), samples: z.array(sampleSchema).min(1).max(20) })
  .strict()
  .refine((c) => new Set(c.samples.map((s) => s.id)).size === c.samples.length);
export type Corpus = z.infer<typeof corpusSchema>;
export const commandSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("load"), id: z.number().int(), model: modelId }).strict(),
  z
    .object({
      kind: z.literal("transcribe"),
      id: z.number().int(),
      audio: z.instanceof(Float32Array),
    })
    .strict(),
]);
export type Command = z.infer<typeof commandSchema>;
export const responseSchema = z.discriminatedUnion("kind", [
  z
    .object({ kind: z.literal("progress"), id: z.number(), bytes: z.number().nonnegative() })
    .strict(),
  z
    .object({
      kind: z.literal("ready"),
      id: z.number(),
      loadMs: z.number().nonnegative(),
      artifactBytes: z.number().nonnegative(),
      filesMeasured: z.number().int().nonnegative(),
    })
    .strict(),
  z
    .object({
      kind: z.literal("result"),
      id: z.number(),
      text: z.string().max(20000),
      elapsedMs: z.number().nonnegative(),
    })
    .strict(),
  z.object({ kind: z.literal("error"), id: z.number(), code: z.literal("ENGINE_FAILED") }).strict(),
]);
export type Response = z.infer<typeof responseSchema>;
export const cacheName = "coordenafacil-dictation-spike-models";
export const criteria = {
  version: 1,
  samples: 20,
  maxWer: 0.2,
  maxRealTimeFactor: 1,
  maxWaitMs: 20000,
  maxColdLoadMs: 120000,
  maxArtifactBytes: 100 * 1024 * 1024,
} as const;
