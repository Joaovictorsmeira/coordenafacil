import { z } from "zod";

const environmentSchema = z
  .object({
    APP_ENV: z.enum(["development", "demo", "production"]),
    STORAGE_DRIVER: z.enum(["local", "supabase"]).default("local"),
    PORT: z.coerce.number().int().min(1).max(65535).default(3000),
    HOST: z.string().trim().min(1).optional(),
  })
  .refine((env) => env.APP_ENV === "development" || env.STORAGE_DRIVER === "supabase", {
    path: ["STORAGE_DRIVER"],
    message: "Published environments require Supabase storage",
  });

export function readConfig(input: NodeJS.ProcessEnv) {
  const result = environmentSchema.safeParse(input);
  if (!result.success) {
    // Report only the invalid key. Environment values can contain credentials.
    const keys = result.error.issues.map((issue) => issue.path.join("."));
    throw new Error(`Invalid environment configuration: ${keys.join(", ")}`);
  }
  return result.data;
}
