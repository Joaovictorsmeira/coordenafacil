import {
  assistantSettingsSchema,
  improveWritingSchema,
  transcribeAudioSchema,
} from "@coordenafacil/shared";
import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import { authenticatedUser, requirePermission } from "../../policies/index.ts";
import type { OccurrenceAiService } from "./service.ts";

export const occurrenceAssistantRoutes = [
  { method: "GET", url: "/api/occurrence-assistant/options", action: "occurrence.assist" },
  { method: "POST", url: "/api/occurrence-assistant/settings", action: "settings.manage" },
  { method: "POST", url: "/api/occurrence-assistant/transcribe", action: "occurrence.assist" },
  { method: "POST", url: "/api/occurrence-assistant/improve", action: "occurrence.assist" },
] as const;
async function abortable(
  req: FastifyRequest,
  reply: FastifyReply,
  task: (signal: AbortSignal) => Promise<unknown>,
) {
  const controller = new AbortController();
  const abort = () => controller.abort();
  const close = () => {
    if (!reply.raw.writableEnded) abort();
  };
  req.raw.once("aborted", abort);
  reply.raw.once("close", close);
  try {
    return await task(controller.signal);
  } finally {
    req.raw.off("aborted", abort);
    reply.raw.off("close", close);
  }
}
export function registerOccurrenceAssistantRoutes(
  app: FastifyInstance,
  service: OccurrenceAiService,
) {
  const access = { preHandler: requirePermission("occurrence.assist") };
  const limited = {
    ...access,
    config: {
      rateLimit: {
        max: 10,
        timeWindow: "1 minute",
        keyGenerator: (req: FastifyRequest) => req.auth?.user.id ?? req.ip,
      },
    },
  };
  app.get("/api/occurrence-assistant/options", access, (req) =>
    service.options(authenticatedUser(req)),
  );
  app.post(
    "/api/occurrence-assistant/settings",
    { preHandler: requirePermission("settings.manage") },
    (req) =>
      service.configure(authenticatedUser(req), assistantSettingsSchema.parse(req.body).enabled),
  );
  app.post(
    "/api/occurrence-assistant/transcribe",
    { ...limited, bodyLimit: 2560300 },
    (req, reply) => {
      const input = transcribeAudioSchema.parse(req.body);
      return abortable(req, reply, (signal) =>
        service.execute(authenticatedUser(req), "transcribe", input.audioBase64, signal),
      );
    },
  );
  app.post("/api/occurrence-assistant/improve", limited, (req, reply) => {
    const input = improveWritingSchema.parse(req.body);
    return abortable(req, reply, (signal) =>
      service.execute(authenticatedUser(req), "improve", input.text, signal),
    );
  });
}
