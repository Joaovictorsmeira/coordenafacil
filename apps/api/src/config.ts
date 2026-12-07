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

export function readDatabaseUrl(input: NodeJS.ProcessEnv, test = false) {
  const key = test ? "TEST_DATABASE_URL" : "DATABASE_URL";
  const value =
    input[key] ??
    (test ? "postgresql://coordenafacil:local_dev@127.0.0.1:5432/coordenafacil_test" : undefined);
  const result = z.url().safeParse(value);
  if (!result.success) throw new Error("Invalid database configuration");
  const url = new URL(result.data);
  if (!["postgres:", "postgresql:"].includes(url.protocol))
    throw new Error("Invalid database configuration");
  if (
    (test || input.APP_ENV === "development") &&
    (!["localhost", "127.0.0.1", "[::1]"].includes(url.hostname) ||
      url.pathname !== (test ? "/coordenafacil_test" : "/coordenafacil_dev") ||
      url.search !== "" ||
      url.hash !== "")
  ) {
    throw new Error("Local database required");
  }
  return result.data;
}

export function readAuthSecret(input: NodeJS.ProcessEnv) {
  const value =
    input.AUTH_SECRET ||
    (input.APP_ENV === "development" ? "development-only-auth-secret-2026!" : undefined);
  if (!value || value.length < 32) throw new Error("Invalid authentication configuration");
  return value;
}
