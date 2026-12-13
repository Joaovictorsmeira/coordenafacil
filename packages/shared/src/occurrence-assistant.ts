import { z } from "zod";

export const assistantOptionsSchema = z.strictObject({
  configured: z.boolean(),
  enabled: z.boolean(),
  available: z.boolean(),
});
export const assistantSettingsSchema = z.strictObject({ enabled: z.boolean() });
export const improveWritingSchema = z.strictObject({
  text: z.string().trim().min(3).max(5000),
  externalProcessing: z.literal(true),
});
export const transcribeAudioSchema = z.strictObject({
  audioBase64: z
    .string()
    .min(60)
    .max(2560060)
    .regex(/^[A-Za-z0-9+/]+={0,2}$/),
  externalProcessing: z.literal(true),
});
export const assistantTextSchema = z.strictObject({ text: z.string().trim().min(1).max(5000) });
