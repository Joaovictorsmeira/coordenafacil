import { fileURLToPath } from "node:url";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import type { Database } from "./connection.ts";

export async function migrateDatabase(db: Database) {
  // The connection pool has one connection. This session lock serializes runners,
  // including the metadata read that Drizzle performs before its transaction.
  await db.execute("SELECT pg_advisory_lock(48132602)");
  try {
    await migrate(db, {
      migrationsFolder: fileURLToPath(new URL("./migrations/", import.meta.url)),
    });
  } finally {
    await db.execute("SELECT pg_advisory_unlock(48132602)");
  }
}
