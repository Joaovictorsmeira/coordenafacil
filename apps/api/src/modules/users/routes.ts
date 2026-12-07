import { createUserSchema, userIdSchema } from "@coordenafacil/shared";
import type { FastifyInstance } from "fastify";
import { ApiError } from "../../errors.ts";
import { requirePermission } from "../../policies/index.ts";
import type { UserService } from "./service.ts";

export const userRoutes = [
  { method: "GET", url: "/api/users", action: "user.manage" },
  { method: "POST", url: "/api/users", action: "user.manage" },
  { method: "POST", url: "/api/users/:id/deactivate", action: "user.manage" },
  { method: "POST", url: "/api/users/:id/password-reset", action: "user.manage" },
] as const;
export function registerUserRoutes(app: FastifyInstance, service: UserService) {
  const options = { preHandler: requirePermission("user.manage") };
  app.get("/api/users", options, async (request) => {
    if (!request.auth) throw new ApiError(401, "UNAUTHENTICATED");
    return { users: await service.list(request.auth.user.id) };
  });
  app.post("/api/users", options, async (request, reply) => {
    if (!request.auth) throw new ApiError(401, "UNAUTHENTICATED");
    const input = createUserSchema.parse(request.body);
    return reply.code(201).send(await service.create(request.auth.user.id, input));
  });
  app.post("/api/users/:id/deactivate", options, async (request, reply) => {
    if (!request.auth) throw new ApiError(401, "UNAUTHENTICATED");
    const { id } = userIdSchema.parse(request.params);
    await service.deactivate(request.auth.user.id, id);
    return reply.code(204).send();
  });
  app.post("/api/users/:id/password-reset", options, async (request) => {
    if (!request.auth) throw new ApiError(401, "UNAUTHENTICATED");
    const { id } = userIdSchema.parse(request.params);
    return service.resetPassword(request.auth.user.id, id);
  });
}
