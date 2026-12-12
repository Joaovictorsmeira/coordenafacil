import {
  certificateCreateSchema,
  certificateFiltersSchema,
  certificateSettingsSchema,
  idParamsSchema,
} from "@coordenafacil/shared";
import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { authenticatedUser, requirePermission } from "../../policies/index.ts";
import type { CertificateService } from "./service.ts";

export const certificateRoutes = [
  { method: "GET", url: "/api/certificates/options", action: "certificate.manage" },
  { method: "POST", url: "/api/certificates/settings", action: "settings.manage" },
  { method: "POST", url: "/api/certificates/list", action: "certificate.manage" },
  { method: "POST", url: "/api/certificates", action: "certificate.manage" },
  { method: "GET", url: "/api/certificates/:id", action: "certificate.manage" },
  { method: "POST", url: "/api/certificates/:id/delete", action: "certificate.manage" },
  { method: "GET", url: "/api/certificates/:id/file", action: "certificate.manage" },
] as const;
export function registerCertificateRoutes(app: FastifyInstance, service: CertificateService) {
  const office = { preHandler: requirePermission("certificate.manage") };
  app.get("/api/certificates/options", office, (req) => service.options(authenticatedUser(req)));
  app.post(
    "/api/certificates/settings",
    { preHandler: requirePermission("settings.manage") },
    (req) =>
      service.configure(
        authenticatedUser(req),
        certificateSettingsSchema.parse(req.body).attachmentEnabled,
      ),
  );
  app.post("/api/certificates/list", office, (req) =>
    service.list(authenticatedUser(req), certificateFiltersSchema.parse(req.body)),
  );
  app.post("/api/certificates", { ...office, bodyLimit: 7100000 }, async (req, reply) => {
    reply.code(201);
    return service.create(authenticatedUser(req), certificateCreateSchema.parse(req.body));
  });
  app.get("/api/certificates/:id", office, (req) =>
    service.detail(authenticatedUser(req), idParamsSchema.parse(req.params).id),
  );
  app.post("/api/certificates/:id/delete", office, async (req, reply) => {
    z.strictObject({}).parse(req.body);
    await service.remove(authenticatedUser(req), idParamsSchema.parse(req.params).id);
    reply.code(204).send();
  });
  app.get("/api/certificates/:id/file", office, async (req, reply) => {
    const { id } = idParamsSchema.parse(req.params),
      file = await service.download(authenticatedUser(req), id);
    return reply
      .type(file.mime)
      .header(
        "Content-Disposition",
        `attachment; filename="anexo-${id}.${file.mime === "application/pdf" ? "pdf" : "jpg"}"`,
      )
      .header("X-Content-Type-Options", "nosniff")
      .header("Content-Security-Policy", "sandbox; default-src 'none'")
      .send(file.bytes);
  });
}
