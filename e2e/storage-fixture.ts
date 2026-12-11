// Test process preload only. Production starts server.js without this module.
// Exercise the real Supabase driver without sending health files to a remote service.
import "./assistant-fixture.ts";

const originalFetch = globalThis.fetch;
const objects = new Map<string, Uint8Array>();
globalThis.fetch = async (input, options) => {
  const url = new URL(input instanceof Request ? input.url : input);
  if (url.origin !== "https://e2e-storage-only.supabase.co") return originalFetch(input, options);
  if (new Headers(options?.headers).get("apikey") !== "sb_secret_fictitious_e2e_storage_key")
    return new Response(null, { status: 403 });
  if (url.pathname.startsWith("/storage/v1/bucket/")) return Response.json({ public: false });
  const key = url.pathname
    .replace("/storage/v1/object/authenticated/", "")
    .replace("/storage/v1/object/", "");
  if (options?.method === "POST") {
    if (objects.has(key)) return new Response(null, { status: 409 });
    if (!(options.body instanceof Uint8Array)) return new Response(null, { status: 400 });
    objects.set(key, new Uint8Array(options.body));
    return Response.json({});
  }
  if (options?.method === "DELETE") {
    objects.delete(key);
    return Response.json({});
  }
  const object = objects.get(key);
  return object ? new Response(new Uint8Array(object)) : new Response(null, { status: 404 });
};
