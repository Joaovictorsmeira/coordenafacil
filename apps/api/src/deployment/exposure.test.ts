import { spawnSync } from "node:child_process";
import { getTableName, is } from "drizzle-orm";
import { PgTable } from "drizzle-orm/pg-core";
import { expect, it } from "vitest";
import * as schema from "../db/schema.ts";
import { checkSupabaseExposure, exposureTables } from "./exposure.ts";

const input = {
  SUPABASE_URL: "https://fixture.supabase.co",
  SUPABASE_ANON_KEY: "sb_publishable_fixture_public_key",
};
const probe = () => Response.json({ disable_signup: true });
it("the CLI fails without logging the supplied key or URL", () => {
  const secret = "sb_secret_fixture_must_not_be_printed";
  const endpoint = "https://fixture.supabase.co";
  const child = spawnSync(process.execPath, ["scripts/check-supabase-exposure.ts"], {
    cwd: new URL("../../../../", import.meta.url),
    env: { ...process.env, SUPABASE_URL: endpoint, SUPABASE_ANON_KEY: secret },
    encoding: "utf8",
    timeout: 15000,
  });
  expect(child.error).toBeUndefined();
  expect(child.status).toBe(1);
  expect(child.stderr).toContain("INVALID_EXPOSURE_CONFIG");
  expect(child.stderr).not.toContain(secret);
  expect(child.stderr).not.toContain(endpoint);
});
const blocked = () =>
  Response.json({ code: "42501", message: "permission denied" }, { status: 403 });
function stub(tableResponse: () => Response): typeof fetch {
  return async (url) =>
    new URL(String(url)).pathname === "/auth/v1/settings" ? probe() : tableResponse();
}
it("covers every application table", () => {
  expect(exposureTables.map(([name]) => name).sort()).toEqual(
    Object.values(schema)
      .filter((value) => is(value, PgTable))
      .map(getTableName)
      .sort(),
  );
});
it("verifies the key, makes bounded reads and accepts blocked tables", async () => {
  const paths: string[] = [];
  const fetcher: typeof fetch = async (url, options) => {
    const parsed = new URL(String(url));
    paths.push(parsed.pathname);
    expect(options?.redirect).toBe("error");
    expect(options?.headers).toEqual({ apikey: input.SUPABASE_ANON_KEY });
    if (parsed.pathname === "/auth/v1/settings") return probe();
    expect(parsed.searchParams.get("limit")).toBe("1");
    expect(["id", "key"]).toContain(parsed.searchParams.get("select"));
    return blocked();
  };
  expect(await checkSupabaseExposure(input, fetcher)).toEqual({ checkedTables: 12 });
  expect(paths[0]).toBe("/auth/v1/settings");
  expect(paths).toHaveLength(13);
});
it("accepts a disabled Data API after validating the public key", async () => {
  expect(
    await checkSupabaseExposure(
      input,
      stub(() => Response.json({ message: "Data API disabled" }, { status: 404 })),
    ),
  ).toEqual({ checkedTables: 12 });
});
it("fails for any returned record, or even an accessible empty table", async () => {
  await expect(
    checkSupabaseExposure(
      input,
      stub(() => Response.json([{ id: "fixture" }])),
    ),
  ).rejects.toMatchObject({ code: "DATA_EXPOSED", table: "users" });
  await expect(
    checkSupabaseExposure(
      input,
      stub(() => Response.json([])),
    ),
  ).rejects.toMatchObject({ code: "TABLE_REACHABLE" });
});
it("does not mistake invalid credentials, redirects, outages or HTML errors for protection", async () => {
  await expect(
    checkSupabaseExposure(input, async () =>
      Response.json({ message: "Invalid key" }, { status: 401 }),
    ),
  ).rejects.toMatchObject({ code: "PUBLIC_KEY_NOT_VALIDATED" });
  for (const response of [
    () => new Response("bad gateway", { status: 502 }),
    () => new Response("<html>missing</html>", { status: 404 }),
    () => Response.json({ message: "redirect" }, { status: 302 }),
  ]) {
    await expect(checkSupabaseExposure(input, stub(response))).rejects.toMatchObject({
      code: "EXPOSURE_CHECK_INCONCLUSIVE",
    });
  }
  await expect(
    checkSupabaseExposure(input, async () => {
      throw new Error("fixture-secret");
    }),
  ).rejects.toMatchObject({ message: "EXPOSURE_CHECK_UNAVAILABLE" });
});
it("refuses service keys and URLs that could disclose a key elsewhere", async () => {
  const jwt = (role: string) =>
    `fixture.${Buffer.from(JSON.stringify({ role })).toString("base64url")}.signature`;
  for (const SUPABASE_ANON_KEY of [
    "sb_secret_fixture_secret_key",
    jwt("service_role"),
    "bad-key",
  ]) {
    await expect(
      checkSupabaseExposure({ ...input, SUPABASE_ANON_KEY }, async () => {
        throw new Error("must not fetch");
      }),
    ).rejects.toMatchObject({ code: "INVALID_EXPOSURE_CONFIG" });
  }
  for (const SUPABASE_URL of [
    "http://fixture.supabase.co",
    "https://example.invalid",
    "https://key@fixture.supabase.co",
    "https://fixture.supabase.co/rest",
    "https://fixture.supabase.co?secret=value",
  ]) {
    await expect(
      checkSupabaseExposure({ ...input, SUPABASE_URL }, stub(blocked)),
    ).rejects.toMatchObject({ code: "INVALID_EXPOSURE_CONFIG" });
  }
  expect(
    await checkSupabaseExposure({ ...input, SUPABASE_ANON_KEY: jwt("anon") }, stub(blocked)),
  ).toEqual({ checkedTables: 12 });
});
