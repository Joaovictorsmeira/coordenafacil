import { eq } from "drizzle-orm";
import { z } from "zod";
import { connectDatabase } from "../db/connection.ts";
import { users } from "../db/schema.ts";
import { PrivacyService } from "../modules/privacy/service.ts";
import { createFileStorage } from "../storage/file-storage.ts";
export async function runRetention(input: NodeJS.ProcessEnv, execute: boolean) {
  const environment = z.enum(["development", "demo", "production"]).parse(input.APP_ENV),
    id = z.uuid().parse(input.DIRECTION_USER_ID);
  const connection = connectDatabase(input);
  try {
    const [actor] = await connection.db
      .select({ id: users.id, role: users.role, active: users.active })
      .from(users)
      .where(eq(users.id, id));
    if (!actor?.active || actor.role !== "direction") throw new Error("DIRECTION_REQUIRED");
    const service = new PrivacyService(connection.db, createFileStorage(environment, input));
    if (execute) {
      const result = await service.run(actor);
      return `Rotina concluída: ${result.processed} alunos; ${result.pendingFiles} anexos pendentes.`;
    }
    const result = await service.preview(actor);
    return `Prévia: ${result.eligible} alunos elegíveis; rotina ${result.settings.enabled ? "habilitada" : "desligada"}.`;
  } finally {
    await connection.client.end();
  }
}
