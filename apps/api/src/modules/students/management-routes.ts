import {
  activeStudentSchema,
  idParamsSchema,
  importConfirmSchema,
  importInputSchema,
  schoolClassInputSchema,
  studentCreateSchema,
  studentInputSchema,
  studentListFiltersSchema,
  transferSchema,
} from "@coordenafacil/shared";
import type { FastifyInstance } from "fastify";
import { z } from "zod";
import type { Database } from "../../db/connection.ts";
import { authenticatedUser, requirePermission } from "../../policies/index.ts";
import { StudentManagement } from "./management.ts";

export const studentManagementRoutes = [
  { method: "GET", url: "/api/school-classes", action: "student.manage" },
  { method: "POST", url: "/api/school-classes", action: "student.manage" },
  { method: "POST", url: "/api/school-classes/:id/edit", action: "student.manage" },
  { method: "POST", url: "/api/school-classes/:id/delete", action: "student.manage" },
  { method: "GET", url: "/api/students", action: "student.view" },
  { method: "POST", url: "/api/students/list", action: "student.view" },
  { method: "POST", url: "/api/students", action: "student.manage" },
  { method: "GET", url: "/api/students/:id/details", action: "student.view" },
  { method: "POST", url: "/api/students/:id/edit", action: "student.manage" },
  { method: "POST", url: "/api/students/:id/active", action: "student.manage" },
  { method: "POST", url: "/api/students/:id/transfer", action: "student.manage" },
  { method: "POST", url: "/api/students/import/preview", action: "student.manage" },
  { method: "POST", url: "/api/students/import/confirm", action: "student.manage" },
] as const;
export function registerStudentManagement(app: FastifyInstance, db: Database) {
  const service = new StudentManagement(db);
  const manage = { preHandler: requirePermission("student.manage") };
  const view = { preHandler: requirePermission("student.view") };
  app.get("/api/school-classes", manage, (req) => service.classes(authenticatedUser(req)));
  app.post("/api/school-classes", manage, (req, reply) => {
    reply.code(201);
    return service.saveClass(authenticatedUser(req), schoolClassInputSchema.parse(req.body));
  });
  app.post("/api/school-classes/:id/edit", manage, (req) =>
    service.saveClass(
      authenticatedUser(req),
      schoolClassInputSchema.parse(req.body),
      idParamsSchema.parse(req.params).id,
    ),
  );
  app.post("/api/school-classes/:id/delete", manage, async (req, reply) => {
    await service.deleteClass(authenticatedUser(req), idParamsSchema.parse(req.params).id);
    reply.code(204).send();
  });
  app.get("/api/students", view, (req) => {
    const { page } = z
      .object({ page: z.coerce.number().int().min(1).max(100000).default(1) })
      .parse(req.query);
    return service.legacyList(authenticatedUser(req), page);
  });
  app.post("/api/students/list", view, (req) =>
    service.list(authenticatedUser(req), studentListFiltersSchema.parse(req.body)),
  );
  app.post("/api/students", manage, (req, reply) => {
    reply.code(201);
    return service.create(authenticatedUser(req), studentCreateSchema.parse(req.body));
  });
  app.get("/api/students/:id/details", view, (req) =>
    service.detail(authenticatedUser(req), idParamsSchema.parse(req.params).id),
  );
  app.post("/api/students/:id/edit", manage, (req) =>
    service.edit(
      authenticatedUser(req),
      idParamsSchema.parse(req.params).id,
      studentInputSchema.parse(req.body),
    ),
  );
  app.post("/api/students/:id/active", manage, (req) =>
    service.active(
      authenticatedUser(req),
      idParamsSchema.parse(req.params).id,
      activeStudentSchema.parse(req.body).active,
    ),
  );
  app.post("/api/students/:id/transfer", manage, async (req, reply) => {
    await service.transfer(
      authenticatedUser(req),
      idParamsSchema.parse(req.params).id,
      transferSchema.parse(req.body),
    );
    reply.code(204).send();
  });
  app.post("/api/students/import/preview", { ...manage, bodyLimit: 1500000 }, (req) =>
    service.preview(authenticatedUser(req), importInputSchema.parse(req.body)),
  );
  app.post("/api/students/import/confirm", { ...manage, bodyLimit: 1500000 }, (req) => {
    const { reviewToken, ...input } = importConfirmSchema.parse(req.body);
    return service.confirm(authenticatedUser(req), input, reviewToken);
  });
}
