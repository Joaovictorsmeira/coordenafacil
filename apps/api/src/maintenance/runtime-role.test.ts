import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { afterAll, beforeAll, expect, it } from "vitest";
import { createTestDatabase } from "../../test/database.ts";

let fixture: Awaited<ReturnType<typeof createTestDatabase>>;
const role = `cf_api_test_${randomUUID().replaceAll("-", "")}`;
beforeAll(async () => {
  fixture = await createTestDatabase();
  const sql = await readFile(
    new URL("../../../../scripts/runtime-role.sql", import.meta.url),
    "utf8",
  );
  await fixture.client.unsafe(sql.replaceAll("coordenafacil_api", role));
}, 120000);
afterAll(async () => {
  if (fixture) {
    await fixture.client.unsafe(`DROP OWNED BY "${role}"`);
    await fixture.client.unsafe(`DROP ROLE "${role}"`);
    await fixture.close();
  }
}, 30000);
it("allows application work through RLS without ownership, DDL or mutation privileges on audit", async () => {
  await fixture.client.begin(async (tx) => {
    await tx.unsafe(`SET LOCAL ROLE "${role}"`);
    expect(await tx`SELECT id FROM students`).toEqual([]);
    expect((await tx`SELECT public.normalize_name('Fictício') AS value`)[0]?.value).toBe(
      "ficticio",
    );
    await tx`INSERT INTO audit_log(action,entity_type) VALUES('audit.view','audit')`;
    expect((await tx`SELECT id FROM audit_log`).length).toBeGreaterThan(0);
  });
  for (const statement of [
    "DELETE FROM audit_log",
    "UPDATE audit_log SET action='changed'",
    "TRUNCATE audit_log",
    "ALTER TABLE audit_log DISABLE TRIGGER ALL",
    "CREATE TABLE public.forbidden_runtime_table(id int)",
  ]) {
    await expect(
      fixture.client.begin(async (tx) => {
        await tx.unsafe(`SET LOCAL ROLE "${role}"`);
        await tx.unsafe(statement);
      }),
    ).rejects.toMatchObject({ code: "42501" });
  }
});
