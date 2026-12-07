import { studentSearchSchema } from "@coordenafacil/shared";
import type { FastifyInstance } from "fastify";
import type { Database } from "../../db/connection.ts";
import { authenticatedUser, requirePermission } from "../../policies/index.ts";
import { StudentService } from "./service.ts";
export const studentRoutes = [
  { method: "GET", url: "/api/students/lookup", action: "student.list" },
  { method: "POST", url: "/api/students/search", action: "student.list" },
] as const;
export function registerStudentRoutes(app: FastifyInstance, db: Database) {
  const service = new StudentService(db);
  app.get("/api/students/lookup", { preHandler: requirePermission("student.list") }, async (req) =>
    service.lookup(authenticatedUser(req)),
  );
  app.post(
    "/api/students/search",
    { preHandler: requirePermission("student.list") },
    async (req) => {
      const input = studentSearchSchema.parse(req.body);
      return service.search(authenticatedUser(req), input.q);
    },
  );
}
