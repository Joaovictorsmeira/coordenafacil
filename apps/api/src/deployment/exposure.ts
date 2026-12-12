import { z } from "zod";

export const exposureTables = [
  ["users", "id"],
  ["sessions", "id"],
  ["login_throttles", "key"],
  ["students", "id"],
  ["school_classes", "id"],
  ["enrollments", "id"],
  ["occurrence_types", "id"],
  ["occurrences", "id"],
  ["occurrence_notes", "id"],
  ["audit_log", "id"],
  ["settings", "key"],
  ["issued_documents", "id"],
  ["medical_certificates", "id"],
  ["files", "id"],
  ["usage_metrics", "id"],
  ["storage_deletions", "key"],
] as const;
export class ExposureError extends Error {
  code: string;
  table: string | undefined;
  constructor(code: string, table?: string) {
    super(code);
    this.code = code;
    this.table = table;
  }
}
function publicKey(value: string) {
  if (/^sb_publishable_[A-Za-z0-9_-]{10,}$/.test(value)) return true;
  try {
    const parts = value.split(".");
    if (parts.length !== 3) return false;
    const payload = JSON.parse(Buffer.from(parts[1] ?? "", "base64url").toString("utf8"));
    return z.object({ role: z.literal("anon") }).safeParse(payload).success;
  } catch {
    return false;
  }
}
export async function checkSupabaseExposure(
  input: NodeJS.ProcessEnv,
  fetcher: typeof fetch = fetch,
) {
  const config = z
    .object({ SUPABASE_URL: z.url(), SUPABASE_ANON_KEY: z.string().refine(publicKey) })
    .safeParse(input);
  if (!config.success) throw new ExposureError("INVALID_EXPOSURE_CONFIG");
  const base = new URL(config.data.SUPABASE_URL);
  if (
    base.protocol !== "https:" ||
    !/^[a-z0-9-]+\.supabase\.co$/.test(base.hostname) ||
    base.port ||
    base.username ||
    base.password ||
    base.search ||
    base.hash ||
    base.pathname !== "/"
  )
    throw new ExposureError("INVALID_EXPOSURE_CONFIG");
  const key = config.data.SUPABASE_ANON_KEY;
  const headers = {
    apikey: key,
    ...(key.startsWith("sb_publishable_") ? {} : { Authorization: `Bearer ${key}` }),
  };
  async function get(path: string, table?: string) {
    try {
      return await fetcher(new URL(path, base), {
        headers,
        redirect: "error",
        cache: "no-store",
        signal: AbortSignal.timeout(10000),
      });
    } catch {
      throw new ExposureError("EXPOSURE_CHECK_UNAVAILABLE", table);
    }
  }
  // A rejected or mistyped key must never make inaccessible tables look protected.
  const probe = await get("/auth/v1/settings");
  const settings = await probe.json().catch(() => null);
  if (
    probe.status !== 200 ||
    !z.object({ disable_signup: z.boolean() }).safeParse(settings).success
  )
    throw new ExposureError("PUBLIC_KEY_NOT_VALIDATED");
  for (const [table, column] of exposureTables) {
    const response = await get(`/rest/v1/${table}?select=${column}&limit=1`, table);
    const body: unknown = await response.json().catch(() => null);
    if (Array.isArray(body) && body.length > 0) throw new ExposureError("DATA_EXPOSED", table);
    if (response.status === 200) throw new ExposureError("TABLE_REACHABLE", table);
    const error = z.object({ code: z.string().optional(), message: z.string() }).safeParse(body);
    if (
      error.success &&
      (([401, 403].includes(response.status) && error.data.code === "42501") ||
        response.status === 404)
    )
      continue;
    throw new ExposureError("EXPOSURE_CHECK_INCONCLUSIVE", table);
  }
  return { checkedTables: exposureTables.length };
}
