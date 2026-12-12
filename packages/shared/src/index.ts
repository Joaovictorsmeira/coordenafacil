import { z } from "zod";

export * from "./auth.ts";
export * from "./certificates.ts";
export * from "./dashboard.ts";
export * from "./documents.ts";
export * from "./occurrence-assistant.ts";
export * from "./occurrences.ts";
export * from "./operations.ts";
export * from "./students.ts";

export const healthSchema = z.strictObject({ status: z.literal("ok") });
export type Health = z.infer<typeof healthSchema>;
export * from "./sync.ts";
