import { and, eq, isNull } from "drizzle-orm";
import { logAudit } from "../audit/index.ts";
import type { Database } from "./connection.ts";
import { students } from "./schema.ts";
import { demoStudentNames, legacyDemoNames, seedId } from "./seed.ts";

// Replay the old seed exactly; never replace an edited or anonymized pupil.
export async function refreshDemoPresentation(db: Database, environment: string) {
  if (environment !== "development" && environment !== "demo")
    throw new Error("Seed fictício recusado em produção.");
  const legacy = legacyDemoNames(),
    names = demoStudentNames();
  return db.transaction(async (tx) => {
    let updatedCount = 0;
    await tx.execute("SELECT pg_advisory_xact_lock(48132601)");
    for (const [i, name] of names.entries()) {
      const updated = await tx
        .update(students)
        .set({ fullName: name, updatedAt: new Date() })
        .where(
          and(
            eq(students.id, seedId(`student-${i}`)),
            eq(students.fullName, legacy[i] ?? ""),
            eq(students.registrationNumber, `DEMO-${String(i + 1).padStart(4, "0")}`),
            isNull(students.anonymizedAt),
          ),
        )
        .returning({ id: students.id });
      if (updated[0]) {
        updatedCount++;
        await logAudit(tx, {
          actor: null,
          action: "student.update",
          entity: "student",
          entityId: updated[0].id,
        });
      }
    }
    return { updated: updatedCount };
  });
}
