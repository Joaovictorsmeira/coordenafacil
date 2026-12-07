import { sql } from "drizzle-orm";
import type { Database } from "./connection.ts";
import { students } from "./schema.ts";

// 0.3 matches João with "joao" and "Joaum". The setting is local to this transaction.
export async function searchStudents(db: Database, query: string) {
  return db.transaction(async (tx) => {
    await tx.execute(sql`SELECT set_config('search_path',format('public,%I,pg_catalog',n.nspname),true)
      FROM pg_extension e JOIN pg_namespace n ON n.oid=e.extnamespace WHERE e.extname='pg_trgm'`);
    await tx.execute(sql`SELECT set_config('pg_trgm.similarity_threshold','0.3',true)`);
    return tx
      .select({ id: students.id, fullName: students.fullName })
      .from(students)
      .where(
        sql`public.normalize_name(${students.fullName}) % public.normalize_name(${query}) AND ${students.active} = true`,
      )
      .limit(20);
  });
}
