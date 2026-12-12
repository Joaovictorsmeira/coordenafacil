import {
  anonymizeSchema,
  auditFiltersSchema,
  exportFormatSchema,
  metricInputSchema,
  occurrenceIdSchema,
  retentionSettingsSchema,
} from "@coordenafacil/shared";
import type { FastifyInstance } from "fastify";
import { authenticatedUser, requirePermission } from "../../policies/index.ts";
import type { PrivacyService } from "../privacy/service.ts";
import type { OperationsService } from "./service.ts";
export const operationsRoutes = [
  { method: "GET", url: "/api/privacy/students/:id/export", action: "student.export" },
  { method: "POST", url: "/api/privacy/students/:id/anonymize", action: "student.anonymize" },
  { method: "GET", url: "/api/privacy/retention", action: "student.anonymize" },
  { method: "POST", url: "/api/privacy/retention/settings", action: "settings.manage" },
  { method: "POST", url: "/api/privacy/retention/run", action: "student.anonymize" },
  { method: "POST", url: "/api/privacy/storage-cleanup", action: "student.anonymize" },
  { method: "GET", url: "/api/audit", action: "audit.view" },
  { method: "POST", url: "/api/metrics", action: "metrics.record" },
  { method: "GET", url: "/api/metrics", action: "metrics.export" },
  { method: "GET", url: "/api/metrics/export", action: "metrics.export" },
] as const;
export function registerOperationsRoutes(
  app: FastifyInstance,
  privacy: PrivacyService,
  operations: OperationsService,
) {
  app.get(
    "/api/privacy/students/:id/export",
    {
      preHandler: requirePermission("student.export"),
      config: {
        rateLimit: {
          max: 5,
          timeWindow: "1 minute",
          hook: "preHandler",
          keyGenerator: (req) => req.auth?.user.id ?? req.ip,
        },
      },
    },
    async (req, reply) => {
      const id = occurrenceIdSchema.parse(req.params).id,
        { format } = exportFormatSchema.parse(req.query);
      const bytes = await privacy.export(authenticatedUser(req), id, format);
      return reply
        .type(format === "pdf" ? "application/pdf" : "application/json")
        .header("Content-Disposition", `attachment; filename="dados-${id}.${format}"`)
        .header("X-Content-Type-Options", "nosniff")
        .send(bytes);
    },
  );
  app.post(
    "/api/privacy/students/:id/anonymize",
    { preHandler: requirePermission("student.anonymize") },
    async (req) => {
      anonymizeSchema.parse(req.body);
      return privacy.anonymize(authenticatedUser(req), occurrenceIdSchema.parse(req.params).id);
    },
  );
  app.get("/api/privacy/retention", { preHandler: requirePermission("student.anonymize") }, (req) =>
    privacy.preview(authenticatedUser(req)),
  );
  app.post(
    "/api/privacy/retention/settings",
    { preHandler: requirePermission("settings.manage") },
    (req) => privacy.configure(authenticatedUser(req), retentionSettingsSchema.parse(req.body)),
  );
  app.post(
    "/api/privacy/retention/run",
    { preHandler: requirePermission("student.anonymize") },
    (req) => {
      anonymizeSchema.parse(req.body);
      return privacy.run(authenticatedUser(req));
    },
  );
  app.post(
    "/api/privacy/storage-cleanup",
    { preHandler: requirePermission("student.anonymize") },
    (req) => {
      anonymizeSchema.parse(req.body);
      return privacy.cleanup(authenticatedUser(req));
    },
  );
  app.get("/api/audit", { preHandler: requirePermission("audit.view") }, (req) =>
    operations.audit(authenticatedUser(req), auditFiltersSchema.parse(req.query)),
  );
  app.post(
    "/api/metrics",
    {
      preHandler: requirePermission("metrics.record"),
      config: {
        rateLimit: {
          max: 10,
          timeWindow: "1 minute",
          hook: "preHandler",
          keyGenerator: (req) => req.auth?.user.id ?? req.ip,
        },
      },
    },
    async (req, reply) => {
      await operations.record(authenticatedUser(req), metricInputSchema.parse(req.body));
      return reply.code(204).send();
    },
  );
  app.get("/api/metrics", { preHandler: requirePermission("metrics.export") }, (req) =>
    operations.metrics(authenticatedUser(req)),
  );
  app.get(
    "/api/metrics/export",
    { preHandler: requirePermission("metrics.export") },
    async (req, reply) =>
      reply
        .type("text/csv; charset=utf-8")
        .header("Content-Disposition", 'attachment; filename="metricas.csv"')
        .send(await operations.metrics(authenticatedUser(req), true)),
  );
}
