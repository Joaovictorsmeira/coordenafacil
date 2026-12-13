import {
  assignOccurrenceSchema,
  createOccurrenceSchema,
  duplicateDecisionSchema,
  editOccurrenceSchema,
  followUpSchema,
  occurrenceFiltersSchema,
  occurrenceIdSchema,
  occurrenceNoteSchema,
  occurrenceSettingsSchema,
  statusChangeSchema,
} from "@coordenafacil/shared";
import type { FastifyInstance, FastifyRequest } from "fastify";
import { z } from "zod";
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
  { method: "POST", url: "/api/occurrences/:id/duplicate-review", action: "occurrence.review" },
  { method: "POST", url: "/api/occurrences/:id/withdraw", action: "occurrence.withdraw" },
] as const;
// Older installed PWAs use strict response schemas. Opt in to the new notification fields.
const reviewAware = (req: FastifyRequest) => req.headers["x-occurrence-review"] === "1";
function wireSummary<T extends { reviewFlag: string }>(row: T | undefined, aware: boolean) {
  if (!row) return row;
  if (aware)
    return {
      ...row,
      ...(row.reviewFlag === "possible_duplicate" ? { reason: "possible_duplicate" } : {}),
    };
  const { reviewFlag: _reviewFlag, ...legacy } = row;
  return legacy;
}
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
  app.get("/api/occurrences", { preHandler: requirePermission("occurrence.view") }, async (req) => {
    const list = await service.list(
      authenticatedUser(req),
      occurrenceFiltersSchema.parse(req.query),
    );
    return { ...list, items: list.items.map((row) => wireSummary(row, reviewAware(req))) };
  });
  app.post(
    "/api/occurrences",
    { preHandler: requirePermission("occurrence.create") },
    async (req, reply) =>
      reply
        .code(201)
        .send(
          wireSummary(
            await service.create(authenticatedUser(req), createOccurrenceSchema.parse(req.body)),
            reviewAware(req),
          ),
        ),
  );
  app.get(
    "/api/occurrences/:id",
    { preHandler: requirePermission("occurrence.view") },
    async (req) => {
      const data = await service.detail(
        authenticatedUser(req),
        occurrenceIdSchema.parse(req.params).id,
      );
      return { ...data, occurrence: wireSummary(data.occurrence, reviewAware(req)) };
    },
  );
  app.post(
    "/api/occurrences/:id/edit",
    { preHandler: requirePermission("occurrence.edit") },
    async (req) =>
      wireSummary(
        await service.edit(
          authenticatedUser(req),
          occurrenceIdSchema.parse(req.params).id,
          editOccurrenceSchema.parse(req.body),
        ),
        reviewAware(req),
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
  app.post(
    "/api/occurrences/:id/duplicate-review",
    { preHandler: requirePermission("occurrence.review") },
    (req) =>
      service.reviewDuplicate(
        authenticatedUser(req),
        occurrenceIdSchema.parse(req.params).id,
        duplicateDecisionSchema.parse(req.body).decision,
      ),
  );
  app.post(
    "/api/occurrences/:id/withdraw",
    { preHandler: requirePermission("occurrence.withdraw") },
    (req) => {
      z.strictObject({}).parse(req.body);
      return service.reviewDuplicate(
        authenticatedUser(req),
        occurrenceIdSchema.parse(req.params).id,
        "withdraw",
      );
    },
  );
}
