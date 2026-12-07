import { changePasswordSchema, loginSchema } from "@coordenafacil/shared";
import type { FastifyInstance, FastifyReply } from "fastify";
import { ApiError } from "../errors.ts";
import { requireAuth } from "../policies/index.ts";
import { type AuthService, csrfToken, sessionLimits } from "./service.ts";
import type { AuthSession } from "./types.ts";

export const authRoutes = [
  { method: "POST", url: "/api/auth/login", public: true },
  { method: "POST", url: "/api/auth/logout", public: false },
  { method: "GET", url: "/api/auth/me", public: false },
  { method: "POST", url: "/api/auth/password", public: false },
] as const;
export function registerAuthRoutes(app: FastifyInstance, service: AuthService, secure: boolean) {
  function sendSession(reply: FastifyReply, session: AuthSession) {
    reply.setCookie("session", session.token, {
      httpOnly: true,
      secure,
      sameSite: "lax",
      path: "/",
      expires: session.expiresAt,
    });
    return {
      user: session.user,
      csrfToken: csrfToken(session.token),
      expiresAt: session.expiresAt.toISOString(),
      idleExpiresAt: new Date(session.lastSeenAt.getTime() + sessionLimits.idleMs).toISOString(),
    };
  }
  app.post(
    "/api/auth/login",
    { config: { rateLimit: { max: 20, timeWindow: "1 minute" } } },
    async (request, reply) => {
      const { email, password } = loginSchema.parse(request.body);
      const session = await service.login(email, password, request.ip);
      return sendSession(reply, session);
    },
  );
  app.get("/api/auth/me", { preHandler: requireAuth }, async (request, reply) => {
    if (!request.auth) throw new ApiError(401, "UNAUTHENTICATED");
    return sendSession(reply, request.auth);
  });
  app.post("/api/auth/logout", { preHandler: requireAuth }, async (request, reply) => {
    if (!request.auth) throw new ApiError(401, "UNAUTHENTICATED");
    await service.logout(request.auth);
    reply.clearCookie("session", { httpOnly: true, secure, sameSite: "lax", path: "/" });
    return reply.code(204).send();
  });
  app.post("/api/auth/password", { preHandler: requireAuth }, async (request, reply) => {
    if (!request.auth) throw new ApiError(401, "UNAUTHENTICATED");
    const input = changePasswordSchema.parse(request.body);
    const session = await service.changePassword(
      request.auth,
      input.currentPassword,
      input.newPassword,
    );
    return sendSession(reply, session);
  });
}
