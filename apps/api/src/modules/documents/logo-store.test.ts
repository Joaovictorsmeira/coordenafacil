import { randomUUID } from "node:crypto";
import { expect, it } from "vitest";
import { createLogoStore, SupabaseLogoStore } from "./logo-store.ts";

const origin = new URL("https://project-example.supabase.co"),
  key = "fictitious-server-key-for-storage-tests";
it("uses authenticated Storage objects with immutable random keys and checks private buckets", async () => {
  const calls: {
    path: string;
    method: string;
    headers: Headers;
    redirect?: RequestRedirect | undefined;
  }[] = [];
  const bytes = Buffer.from("fictitious-image"),
    id = randomUUID();
  const fetcher: typeof fetch = async (input, options) => {
    const url = new URL(input instanceof Request ? input.url : input);
    calls.push({
      path: url.pathname,
      method: options?.method ?? "GET",
      headers: new Headers(options?.headers),
      redirect: options?.redirect,
    });
    if (url.pathname.includes("/bucket/")) return Response.json({ public: false });
    return options?.method === "GET" ? new Response(bytes) : Response.json({});
  };
  const store = new SupabaseLogoStore(origin, key, "school-files", fetcher);
  await store.put(id, bytes);
  expect(await store.get(id)).toEqual(bytes);
  await store.remove(id);
  expect(calls.map((call) => `${call.method} ${call.path}`)).toEqual([
    "GET /storage/v1/bucket/school-files",
    `POST /storage/v1/object/school-files/school-logos/${id}.png`,
    "GET /storage/v1/bucket/school-files",
    `GET /storage/v1/object/authenticated/school-files/school-logos/${id}.png`,
    `DELETE /storage/v1/object/school-files/school-logos/${id}.png`,
  ]);
  expect(
    calls.every(
      (call) =>
        call.headers.get("authorization") === `Bearer ${key}` &&
        call.headers.get("apikey") === key &&
        call.redirect === "error",
    ),
  ).toBe(true);
  expect(calls[1]?.headers.get("x-upsert")).toBe("false");
});
it("rejects public buckets before uploading or reading images", async () => {
  let calls = 0;
  const fetcher: typeof fetch = async () => {
    calls++;
    return Response.json({ public: true });
  };
  const store = new SupabaseLogoStore(origin, key, "school-files", fetcher);
  await expect(store.put(randomUUID(), Buffer.from("fixture"))).rejects.toMatchObject({
    code: "DOCUMENT_STORAGE_PRIVATE_REQUIRED",
  });
  await expect(store.get(randomUUID())).rejects.toMatchObject({
    code: "DOCUMENT_STORAGE_PRIVATE_REQUIRED",
  });
  expect(calls).toBe(2);
});
it("bounds downloads and hides transport errors and credentials", async () => {
  const fetcher: typeof fetch = async (input) =>
    new URL(input instanceof Request ? input.url : input).pathname.includes("/bucket/")
      ? Response.json({ public: false })
      : new Response(Buffer.alloc(128001));
  await expect(
    new SupabaseLogoStore(origin, key, "school-files", fetcher).get(randomUUID()),
  ).rejects.toMatchObject({ code: "DOCUMENT_STORAGE_UNAVAILABLE" });
  const broken: typeof fetch = async () => {
    throw new Error(key);
  };
  const request = new SupabaseLogoStore(origin, key, "school-files", broken).put(
    randomUUID(),
    Buffer.from("fixture"),
  );
  await expect(request).rejects.toThrow("DOCUMENT_STORAGE_UNAVAILABLE");
  await expect(request).rejects.not.toThrow(key);
});
it("never falls back to local storage in published environments or accepts a public key", async () => {
  const token = (role: string) =>
    `eyJhbGciOiJIUzI1NiJ9.${Buffer.from(JSON.stringify({ role })).toString("base64url")}.fictitious-signature-for-tests`;
  for (const environment of ["demo", "production"] as const) {
    for (const input of [
      {},
      {
        SUPABASE_URL: origin.href,
        SUPABASE_SERVICE_ROLE_KEY: token("anon"),
        SUPABASE_STORAGE_BUCKET: "school-files",
      },
      {
        SUPABASE_URL: "https://untrusted.example",
        SUPABASE_SERVICE_ROLE_KEY: token("service_role"),
        SUPABASE_STORAGE_BUCKET: "school-files",
      },
    ]) {
      await expect(
        createLogoStore(environment, input).put(randomUUID(), Buffer.from("fixture")),
      ).rejects.toMatchObject({ code: "DOCUMENT_STORAGE_REQUIRED" });
    }
    expect(
      createLogoStore(environment, {
        SUPABASE_URL: origin.href,
        SUPABASE_SERVICE_ROLE_KEY: token("service_role"),
        SUPABASE_STORAGE_BUCKET: "school-files",
      }),
    ).toBeInstanceOf(SupabaseLogoStore);
  }
});
