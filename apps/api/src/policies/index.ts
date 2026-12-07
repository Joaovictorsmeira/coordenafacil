import { type Action, permissionMatrix, type Role } from "@coordenafacil/shared";
import type { FastifyRequest } from "fastify";
import { ApiError } from "../errors.ts";

type PolicyUser = { id: string; role: Role };
type Resource = { createdBy: string; createdAt: Date; reviewFlag?: string };
export function can(
  user: PolicyUser | null,
  action: Action,
  resource?: Resource,
  now = new Date(),
) {
  if (action === "document.verify") return true;
  if (!user || !(permissionMatrix[action] as readonly Role[]).includes(user.role)) return false;
  if (user.role !== "teacher") return true;
  if (["occurrence.view", "occurrence.edit", "occurrence.withdraw"].includes(action)) {
    if (!resource || resource.createdBy !== user.id) return false;
    if (action === "occurrence.withdraw") return resource.reviewFlag === "possible_duplicate";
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
export function requirePermission(action: Action) {
  return async (request: FastifyRequest) => {
    await requireAuth(request);
    if (!can(request.auth?.user ?? null, action)) throw new ApiError(403, "FORBIDDEN");
  };
}
