import { assistantTextSchema } from "@coordenafacil/shared";
import { eq, sql } from "drizzle-orm";
import { logAudit } from "../../audit/index.ts";
import type { Database } from "../../db/connection.ts";
import { settings } from "../../db/schema.ts";
import { ApiError } from "../../errors.ts";
import { assertRolePermission, type PolicyUser } from "../../policies/index.ts";
import type { OccurrenceAiProvider } from "./provider.ts";

export function decodeWav(encoded: string) {
  const b = Buffer.from(encoded, "base64");
  if (
    b.toString("base64") !== encoded ||
    b.length < 32044 ||
    b.length > 1920044 ||
    b.toString("ascii", 0, 4) !== "RIFF" ||
    b.readUInt32LE(4) !== b.length - 8 ||
    b.toString("ascii", 8, 16) !== "WAVEfmt " ||
    b.readUInt32LE(16) !== 16 ||
    b.readUInt16LE(20) !== 1 ||
    b.readUInt16LE(22) !== 1 ||
    b.readUInt32LE(24) !== 16000 ||
    b.readUInt32LE(28) !== 32000 ||
    b.readUInt16LE(32) !== 2 ||
    b.readUInt16LE(34) !== 16 ||
    b.toString("ascii", 36, 40) !== "data" ||
    b.readUInt32LE(40) !== b.length - 44 ||
    (b.length - 44) % 2 !== 0
  )
    throw new ApiError(400, "AI_INVALID_AUDIO");
  return b;
}
export class OccurrenceAiService {
  constructor(
    private db: Database,
    private provider: OccurrenceAiProvider | undefined,
    private environment: "development" | "demo" | "production",
  ) {}
  async options(actor: PolicyUser) {
    assertRolePermission(actor, "occurrence.assist");
    const [row] = await this.db
      .select()
      .from(settings)
      .where(eq(settings.key, "dictation_enabled"));
    const configured = !!this.provider && this.environment !== "production";
    const enabled = row?.value === true;
    return { configured, enabled, available: configured && enabled };
  }
  async configure(actor: PolicyUser, enabled: boolean) {
    assertRolePermission(actor, "settings.manage");
    if (enabled && !(await this.options(actor)).configured)
      throw new ApiError(503, "AI_NOT_CONFIGURED");
    await this.db.transaction(async (tx) => {
      await tx
        .insert(settings)
        .values({ key: "dictation_enabled", value: enabled })
        .onConflictDoUpdate({
          target: settings.key,
          set: { value: enabled, updatedAt: new Date() },
        });
      await logAudit(tx, { actor: actor.id, action: "settings.manage", entity: "settings" });
    });
    return this.options(actor);
  }
  async execute(
    actor: PolicyUser,
    kind: "transcribe" | "improve",
    input: string,
    signal: AbortSignal,
  ) {
    assertRolePermission(actor, "occurrence.assist");
    const state = await this.options(actor);
    if (!state.configured || !this.provider) throw new ApiError(503, "AI_NOT_CONFIGURED");
    if (!state.available) throw new ApiError(403, "AI_DISABLED");
    const audio = kind === "transcribe" ? decodeWav(input) : undefined;
    try {
      // Reserve before the external call. A shared daily cap bounds free-tier use across restarts/instances.
      await this.db.transaction(async (tx) => {
        await tx.execute(sql`SELECT pg_advisory_xact_lock(661127102)`);
        const result = await tx.execute(sql`SELECT count(*)::int AS count FROM audit_log
        WHERE action IN ('occurrence.ai.transcribe', 'occurrence.ai.improve')
        AND at >= (date_trunc('day', now() AT TIME ZONE 'UTC') AT TIME ZONE 'UTC')`);
        const count = Number(result[0]?.count ?? 0);
        if (count >= 100) throw new ApiError(429, "AI_LIMIT_REACHED");
        await logAudit(tx, {
          actor: actor.id,
          action: kind === "transcribe" ? "occurrence.ai.transcribe" : "occurrence.ai.improve",
          entity: "occurrence",
        });
      });
      const bounded = AbortSignal.any([
        signal,
        AbortSignal.timeout(kind === "transcribe" ? 45000 : 25000),
      ]);
      const text = audio
        ? await this.provider.transcribe(audio, bounded)
        : await this.provider.improve(input, bounded);
      const result = assistantTextSchema.safeParse({ text });
      if (!result.success) throw new ApiError(502, "AI_INVALID_RESPONSE");
      return result.data;
    } catch (error) {
      if (error instanceof ApiError) throw error;
      throw new ApiError(503, "AI_UNAVAILABLE");
    } finally {
      audio?.fill(0);
    }
  }
}
