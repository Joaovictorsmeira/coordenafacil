import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { readDatabaseUrl } from "../config.ts";
import * as schema from "./schema.ts";

export function connectDatabase(input: NodeJS.ProcessEnv, test = false) {
  const client = postgres(readDatabaseUrl(input, test), {
    max: 1,
    connect_timeout: 10,
    onnotice: () => {},
  });
  return { client, db: drizzle(client, { schema }) };
}

export type Database = ReturnType<typeof connectDatabase>["db"];
export type DatabaseTransaction = Parameters<Parameters<Database["transaction"]>[0]>[0];
