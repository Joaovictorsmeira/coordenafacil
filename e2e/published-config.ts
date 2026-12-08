export function publishedBaseUrl(value: string) {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    throw new Error("Invalid E2E_BASE_URL");
  }
  const local = ["127.0.0.1", "localhost", "[::1]"].includes(url.hostname);
  if (
    (!local && url.protocol !== "https:") ||
    !["http:", "https:"].includes(url.protocol) ||
    url.username ||
    url.password ||
    url.pathname !== "/" ||
    url.search ||
    url.hash
  )
    throw new Error("Invalid E2E_BASE_URL");
  return url.origin;
}
export async function verifyPublishedDemo(base: string) {
  const deadline = Date.now() + 180000;
  let ready = false;
  while (Date.now() < deadline) {
    try {
      const health = await fetch(new URL("/health", base), {
        redirect: "error",
        signal: AbortSignal.timeout(10000),
      });
      const body: unknown = await health.json();
      if (
        health.status === 200 &&
        body &&
        typeof body === "object" &&
        "status" in body &&
        body.status === "ok"
      ) {
        ready = true;
        break;
      }
    } catch {}
    await new Promise((resolve) => setTimeout(resolve, 1500));
  }
  if (!ready) throw new Error("Published demo is unavailable");
  const config = await fetch(new URL("/api/public/config", base), {
    redirect: "error",
    signal: AbortSignal.timeout(10000),
  });
  const body: unknown = await config.json().catch(() => null);
  if (
    config.status !== 200 ||
    !body ||
    typeof body !== "object" ||
    !("environment" in body) ||
    body.environment !== "demo"
  )
    throw new Error("Published smoke requires APP_ENV=demo");
  for (const key of ["E2E_TEACHER_EMAIL", "E2E_COORDINATION_EMAIL"] as const)
    if (process.env[key] && !/^[^@\s]+@demo\.example$/.test(process.env[key]))
      throw new Error("Use fictitious smoke accounts");
}
