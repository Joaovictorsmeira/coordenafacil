import { type Action, permissionMatrix, type Role } from "@coordenafacil/shared";
import type { FastifyRequest } from "fastify";
import type {} from "../auth/types.ts";
import { ApiError } from "../errors.ts";

export type PolicyUser = { id: string; role: Role };
type Resource = { createdBy: string; createdAt: Date; reviewFlag?: string };
export function can(
  user: PolicyUser | null,
  action: Action,
  resource?: Resource,
  now = new Date(),
) {
  if (action === "document.verify") return true;
  if (!user || !(permissionMatrix[action] as readonly Role[]).includes(user.role)) return false;
  if (action === "occurrence.withdraw" || action === "occurrence.review")
    return resource?.createdBy === user.id && resource.reviewFlag === "possible_duplicate";
  if (user.role !== "teacher") return true;
  if (["occurrence.view", "occurrence.edit"].includes(action)) {
    if (!resource || resource.createdBy !== user.id) return false;
    if (action === "occurrence.edit") {
      const age = now.getTime() - resource.createdAt.getTime();
      return age >= 0 && age <= 24 * 60 * 60 * 1000;
    }
  }
  return true;
}
export async function requireAuth(request: FastifyRequest) {
  if (!request.auth) throw new ApiError(401, "UNAUTHENTICATED");
}
export function authenticatedUser(request: FastifyRequest) {
  if (!request.auth) throw new ApiError(401, "UNAUTHENTICATED");
  return request.auth.user;
}
export function requirePermission(action: Action) {
  return async (request: FastifyRequest) => {
    await requireAuth(request);
    assertRolePermission(request.auth?.user ?? null, action);
  };
}

// Routes check the role. Services additionally call can with the loaded resource.
export function assertRolePermission(user: PolicyUser | null, action: Action) {
  if (!user) throw new ApiError(401, "UNAUTHENTICATED");
  if (!(permissionMatrix[action] as readonly Role[]).includes(user.role))
    throw new ApiError(403, "FORBIDDEN");
}
export function assertPermission(
  user: PolicyUser,
  action: Action,
  resource?: Resource,
  now = new Date(),
) {
  if (!can(user, action, resource, now)) throw new ApiError(403, "FORBIDDEN");
}
export function occurrenceAuthorScope(user: PolicyUser) {
  assertRolePermission(user, "occurrence.view");
  return user.role === "teacher" ? user.id : undefined;
}
