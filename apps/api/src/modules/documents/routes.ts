import {
  documentInputSchema,
  documentIssueSchema,
  idParamsSchema,
  schoolDocumentSettingsSchema,
} from "@coordenafacil/shared";
import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { authenticatedUser, requirePermission } from "../../policies/index.ts";
import type { DocumentService } from "./service.ts";

export const documentRoutes = [
  { method: "GET", url: "/api/documents/settings", action: "settings.manage" },
  { method: "POST", url: "/api/documents/settings", action: "settings.manage" },
  { method: "GET", url: "/api/documents", action: "document.declaration" },
  { method: "POST", url: "/api/documents/preview", action: "document.declaration" },
  { method: "POST", url: "/api/documents/issue", action: "document.declaration" },
  { method: "GET", url: "/api/documents/:id/pdf", action: "document.declaration" },
  { method: "POST", url: "/api/documents/:id/revoke", action: "document.revoke" },
  { method: "GET", url: "/api/verify/:code", action: "document.verify" },
] as const;
export function registerDocumentRoutes(app: FastifyInstance, service: DocumentService) {
  const office = { preHandler: requirePermission("document.declaration") };
  const direction = { preHandler: requirePermission("settings.manage"), bodyLimit: 220000 };
  app.get("/api/documents/settings", direction, (req) =>
    service.getSettings(authenticatedUser(req)),
  );
  app.post("/api/documents/settings", direction, (req) =>
    service.saveSettings(authenticatedUser(req), schoolDocumentSettingsSchema.parse(req.body)),
  );
  app.get("/api/documents", office, (req) =>
    service.list(
      authenticatedUser(req),
      z.object({ page: z.coerce.number().int().min(1).max(100000).default(1) }).parse(req.query)
        .page,
    ),
  );
  app.post("/api/documents/preview", office, (req) =>
    service.preview(authenticatedUser(req), documentInputSchema.parse(req.body)),
  );
  app.post("/api/documents/issue", office, async (req, reply) => {
    const { input, reviewToken } = documentIssueSchema.parse(req.body);
    reply.code(201);
    return service.issue(authenticatedUser(req), input, reviewToken);
  });
  app.get("/api/documents/:id/pdf", office, async (req, reply) => {
    const { id } = idParamsSchema.parse(req.params);
    return reply
      .type("application/pdf")
      .header("Content-Disposition", `attachment; filename="documento-${id}.pdf"`)
      .send(await service.pdf(authenticatedUser(req), id));
  });
  app.post(
    "/api/documents/:id/revoke",
    { preHandler: requirePermission("document.revoke") },
    async (req, reply) => {
      z.strictObject({}).parse(req.body);
      await service.revoke(authenticatedUser(req), idParamsSchema.parse(req.params).id);
      reply.code(204).send();
    },
  );
  app.get(
    "/api/verify/:code",
    { config: { rateLimit: { max: 30, timeWindow: "1 minute" } } },
    (req) =>
      service.verify(z.object({ code: z.string().regex(/^[a-f0-9]{32}$/) }).parse(req.params).code),
  );
}
