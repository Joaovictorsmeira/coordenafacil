import { randomUUID } from "node:crypto";
import { mkdtemp, rmdir } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { certificateFileLimit } from "@coordenafacil/shared";
import { describe, expect, it } from "vitest";
import {
  createFileStorage,
  type FileStorage,
  LocalFileStorage,
  SupabaseFileStorage,
} from "./file-storage.ts";

it("allows retrying removal after a previous successful deletion", async () => {
  const storage = new SupabaseFileStorage(
    new URL("https://storage-fixture.supabase.co"),
    "sb_secret_fictitious_storage_key",
    "fixture-files",
    async () => new Response(null, { status: 404 }),
  );
  await expect(storage.remove(randomUUID())).resolves.toBeUndefined();
});

function contract(
  name: string,
  open: () => Promise<{ storage: FileStorage; close: () => Promise<void> }>,
) {
  describe(`FileStorage contract: ${name}`, () => {
    it("round trips opaque keys, refuses replacement and removes only the chosen object", async () => {
      const { storage, close } = await open(),
        first = randomUUID(),
        second = randomUUID();
      try {
        await storage.put(first, Buffer.from("fictitious-content-one"), "image/jpeg");
        await storage.put(second, Buffer.from("fictitious-content-two"), "application/pdf");
        expect(await storage.get(first)).toEqual(Buffer.from("fictitious-content-one"));
        await expect(
          storage.put(first, Buffer.from("replacement"), "image/jpeg"),
        ).rejects.toThrow();
        expect(await storage.get(first)).toEqual(Buffer.from("fictitious-content-one"));
        await storage.remove(first);
        await expect(storage.get(first)).rejects.toThrow();
        expect(await storage.get(second)).toEqual(Buffer.from("fictitious-content-two"));
        await expect(storage.get("../private")).rejects.toThrow();
        await expect(
          storage.put(randomUUID(), Buffer.alloc(certificateFileLimit + 1), "image/jpeg"),
        ).rejects.toThrow();
      } finally {
        await storage.remove(first).catch(() => {});
        await storage.remove(second).catch(() => {});
        await close();
      }
    });
  });
}
contract("local", async () => {
  const directory = await mkdtemp(join(tmpdir(), "coordenafacil-files-"));
  return { storage: new LocalFileStorage(directory), close: () => rmdir(directory) };
});

// Explicit block requirement: only opt-in Storage contract, never a remote database.
if (
  process.env.SUPABASE_TEST_URL &&
  process.env.SUPABASE_TEST_BUCKET &&
  (process.env.SUPABASE_TEST_SECRET_KEY || process.env.SUPABASE_TEST_SERVICE_ROLE_KEY)
) {
  contract("supabase opt-in", async () => ({
    storage: createFileStorage("demo", {
      STORAGE_DRIVER: "supabase",
      SUPABASE_URL: process.env.SUPABASE_TEST_URL,
      SUPABASE_CERTIFICATE_BUCKET: process.env.SUPABASE_TEST_BUCKET,
      SUPABASE_SECRET_KEY: process.env.SUPABASE_TEST_SECRET_KEY,
      SUPABASE_SERVICE_ROLE_KEY: process.env.SUPABASE_TEST_SERVICE_ROLE_KEY,
    }),
    close: async () => {},
  }));
}
it("keeps Supabase objects private and bounded, never putting modern secrets in Bearer", async () => {
  const calls: { path: string; method: string; headers: Headers }[] = [];
  const secret = "sb_secret_fictitious_key_for_storage_contract",
    id = randomUUID();
  const fetcher: typeof fetch = async (input, options) => {
    const url = new URL(input instanceof Request ? input.url : input);
    calls.push({
      path: url.pathname,
      method: options?.method ?? "GET",
      headers: new Headers(options?.headers),
    });
    if (url.pathname.startsWith("/storage/v1/bucket/")) return Response.json({ public: false });
    return options?.method === "GET" ? new Response(Buffer.from("fixture")) : Response.json({});
  };
  const storage = new SupabaseFileStorage(
    new URL("https://example-project.supabase.co"),
    secret,
    "certificate-files",
    fetcher,
  );
  await storage.put(id, Buffer.from("fixture"), "application/pdf");
  expect(await storage.get(id)).toEqual(Buffer.from("fixture"));
  await storage.remove(id);
  expect(calls.map((call) => `${call.method} ${call.path}`)).toEqual([
    "GET /storage/v1/bucket/certificate-files",
    `POST /storage/v1/object/certificate-files/certificates/${id}`,
    "GET /storage/v1/bucket/certificate-files",
    `GET /storage/v1/object/authenticated/certificate-files/certificates/${id}`,
    `DELETE /storage/v1/object/certificate-files/certificates/${id}`,
  ]);
  expect(
    calls.every(
      (call) => call.headers.get("apikey") === secret && !call.headers.has("authorization"),
    ),
  ).toBe(true);
  expect(calls[1]?.headers.get("x-upsert")).toBe("false");
});
it("rejects public buckets, excessive response bodies and transport errors", async () => {
  const origin = new URL("https://example-project.supabase.co"),
    id = randomUUID();
  const publicFetch: typeof fetch = async () => Response.json({ public: true });
  await expect(
    new SupabaseFileStorage(origin, "fixture", "bucket", publicFetch).get(id),
  ).rejects.toMatchObject({ code: "FILE_STORAGE_PRIVATE_REQUIRED" });
  const oversized: typeof fetch = async (input) =>
    new URL(input instanceof Request ? input.url : input).pathname.startsWith("/storage/v1/bucket/")
      ? Response.json({ public: false })
      : new Response(Buffer.alloc(certificateFileLimit + 1));
  await expect(
    new SupabaseFileStorage(origin, "fixture", "bucket", oversized).get(id),
  ).rejects.toMatchObject({ code: "FILE_STORAGE_UNAVAILABLE" });
  const broken: typeof fetch = async () => {
    throw new Error("private-key-must-not-leak");
  };
  await expect(
    new SupabaseFileStorage(origin, "fixture", "bucket", broken).get(id),
  ).rejects.toThrow("FILE_STORAGE_UNAVAILABLE");
});
it("never uses disk for published environments or accepts a public key or untrusted origin", async () => {
  for (const environment of ["demo", "production"] as const) {
    for (const input of [
      { STORAGE_DRIVER: "local" },
      {
        STORAGE_DRIVER: "supabase",
        SUPABASE_URL: "https://example-project.supabase.co",
        SUPABASE_CERTIFICATE_BUCKET: "certificate-files",
        SUPABASE_SECRET_KEY: "sb_publishable_fictitious_public_key",
      },
      {
        STORAGE_DRIVER: "supabase",
        SUPABASE_URL: "https://untrusted.example",
        SUPABASE_CERTIFICATE_BUCKET: "certificate-files",
        SUPABASE_SECRET_KEY: "sb_secret_fictitious_private_key",
      },
    ])
      await expect(
        createFileStorage(environment, input).put(
          randomUUID(),
          Buffer.from("fixture"),
          "image/jpeg",
        ),
      ).rejects.toMatchObject({ code: "FILE_STORAGE_REQUIRED" });
  }
});
