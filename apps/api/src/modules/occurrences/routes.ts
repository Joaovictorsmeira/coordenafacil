import {
  assignOccurrenceSchema,
  createOccurrenceSchema,
  editOccurrenceSchema,
  followUpSchema,
  occurrenceFiltersSchema,
  occurrenceIdSchema,
  occurrenceNoteSchema,
  occurrenceSettingsSchema,
  statusChangeSchema,
} from "@coordenafacil/shared";
import type { FastifyInstance } from "fastify";
import type { Database } from "../../db/connection.ts";
import { authenticatedUser, requirePermission } from "../../policies/index.ts";
import { OccurrenceService } from "./service.ts";

export const occurrenceRoutes = [
  { method: "GET", url: "/api/occurrences/options", action: "occurrence.view" },
  { method: "POST", url: "/api/occurrences/settings", action: "settings.manage" },
  { method: "GET", url: "/api/occurrences", action: "occurrence.view" },
  { method: "POST", url: "/api/occurrences", action: "occurrence.create" },
  { method: "GET", url: "/api/occurrences/:id", action: "occurrence.view" },
  { method: "POST", url: "/api/occurrences/:id/edit", action: "occurrence.edit" },
  { method: "POST", url: "/api/occurrences/:id/status", action: "occurrence.manage" },
  { method: "POST", url: "/api/occurrences/:id/assign", action: "occurrence.manage" },
  { method: "POST", url: "/api/occurrences/:id/follow-up", action: "occurrence.manage" },
  { method: "POST", url: "/api/occurrences/:id/notes", action: "occurrence.manage" },
  { method: "POST", url: "/api/occurrences/:id/delete", action: "occurrence.delete" },
] as const;
export function registerOccurrenceRoutes(app: FastifyInstance, db: Database, now: () => Date) {
  const service = new OccurrenceService(db, now);
  app.get(
    "/api/occurrences/options",
    { preHandler: requirePermission("occurrence.view") },
    async (req) => service.options(authenticatedUser(req)),
  );
  app.post(
    "/api/occurrences/settings",
    { preHandler: requirePermission("settings.manage") },
    async (req) =>
      service.configure(
        authenticatedUser(req),
        occurrenceSettingsSchema.parse(req.body).sigeEnabled,
      ),
  );
  app.get("/api/occurrences", { preHandler: requirePermission("occurrence.view") }, async (req) =>
    service.list(authenticatedUser(req), occurrenceFiltersSchema.parse(req.query)),
  );
  app.post(
    "/api/occurrences",
    { preHandler: requirePermission("occurrence.create") },
    async (req, reply) =>
      reply
        .code(201)
        .send(await service.create(authenticatedUser(req), createOccurrenceSchema.parse(req.body))),
  );
  app.get(
    "/api/occurrences/:id",
    { preHandler: requirePermission("occurrence.view") },
    async (req) => service.detail(authenticatedUser(req), occurrenceIdSchema.parse(req.params).id),
  );
  app.post(
    "/api/occurrences/:id/edit",
    { preHandler: requirePermission("occurrence.edit") },
    async (req) =>
      service.edit(
        authenticatedUser(req),
        occurrenceIdSchema.parse(req.params).id,
        editOccurrenceSchema.parse(req.body),
      ),
  );
  app.post(
    "/api/occurrences/:id/status",
    { preHandler: requirePermission("occurrence.manage") },
    async (req) =>
      service.status(
        authenticatedUser(req),
        occurrenceIdSchema.parse(req.params).id,
        statusChangeSchema.parse(req.body).status,
      ),
  );
  app.post(
    "/api/occurrences/:id/assign",
    { preHandler: requirePermission("occurrence.manage") },
    async (req, reply) => {
      await service.assign(
        authenticatedUser(req),
        occurrenceIdSchema.parse(req.params).id,
        assignOccurrenceSchema.parse(req.body).followUpDueDate,
      );
      return reply.code(204).send();
    },
  );
  app.post(
    "/api/occurrences/:id/follow-up",
    { preHandler: requirePermission("occurrence.manage") },
    async (req, reply) => {
      await service.followUp(
        authenticatedUser(req),
        occurrenceIdSchema.parse(req.params).id,
        followUpSchema.parse(req.body).followUpDueDate,
      );
      return reply.code(204).send();
    },
  );
  app.post(
    "/api/occurrences/:id/notes",
    { preHandler: requirePermission("occurrence.manage") },
    async (req, reply) => {
      await service.note(
        authenticatedUser(req),
        occurrenceIdSchema.parse(req.params).id,
        occurrenceNoteSchema.parse(req.body).text,
      );
      return reply.code(204).send();
    },
  );
  app.post(
    "/api/occurrences/:id/delete",
    { preHandler: requirePermission("occurrence.delete") },
    async (req, reply) => {
      await service.remove(authenticatedUser(req), occurrenceIdSchema.parse(req.params).id);
      return reply.code(204).send();
    },
  );
}
