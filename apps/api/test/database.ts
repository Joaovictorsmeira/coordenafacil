import { randomUUID } from "node:crypto";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { readDatabaseUrl } from "../src/config.ts";
import { migrateDatabase } from "../src/db/migrate.ts";
import * as schema from "../src/db/schema.ts";

export async function createTestDatabase() {
  const base = new URL(readDatabaseUrl(process.env, true));
  const admin = postgres(base.toString(), { max: 1, onnotice: () => {} });
  const name = `coordenafacil_test_${randomUUID().replaceAll("-", "")}`;
  const target = new URL(base);
  target.pathname = `/${name}`;
  const client = postgres(target.toString(), { max: 1, onnotice: () => {} });
  let created = false;
  const close = async () => {
    await client.end();
    if (created) await admin.unsafe(`DROP DATABASE "${name}" WITH (FORCE)`);
    await admin.end();
  };
  try {
    await admin.unsafe(`CREATE DATABASE "${name}"`);
    created = true;
    const db = drizzle(client, { schema });
    await migrateDatabase(db);
    return { db, client, url: target.toString(), close };
  } catch (error) {
    await close();
    throw error;
  }
}
