import { timingSafeEqual } from "node:crypto";
import cookie from "@fastify/cookie";
import rateLimit from "@fastify/rate-limit";
import type { FastifyInstance } from "fastify";
import { ZodError } from "zod";
import { logAudit } from "../audit/index.ts";
import { ApiError } from "../errors.ts";
import { registerCertificateRoutes } from "../modules/certificates/routes.ts";
import { CertificateService } from "../modules/certificates/service.ts";
import { registerDashboardRoutes } from "../modules/dashboard/routes.ts";
import type { LogoStore } from "../modules/documents/logo-store.ts";
import { registerDocumentRoutes } from "../modules/documents/routes.ts";
import { DocumentService } from "../modules/documents/service.ts";
import type { OccurrenceAiProvider } from "../modules/occurrence-assistant/provider.ts";
import { registerOccurrenceAssistantRoutes } from "../modules/occurrence-assistant/routes.ts";
import { OccurrenceAiService } from "../modules/occurrence-assistant/service.ts";
import { registerOccurrenceRoutes } from "../modules/occurrences/routes.ts";
import { registerOperationsRoutes } from "../modules/operations/routes.ts";
import { OperationsService } from "../modules/operations/service.ts";
import { PrivacyService } from "../modules/privacy/service.ts";
import { registerStudentManagement } from "../modules/students/management-routes.ts";
import { registerStudentRoutes } from "../modules/students/routes.ts";
import { registerSyncRoutes } from "../modules/sync/routes.ts";
import { registerUserRoutes } from "../modules/users/routes.ts";
import { UserService } from "../modules/users/service.ts";
import type { FileStorage } from "../storage/file-storage.ts";
import { registerAuthRoutes } from "./routes.ts";
import { type AuthService, csrfToken } from "./service.ts";
import "./types.ts";

export async function registerAuthentication(
  app: FastifyInstance,
  auth: AuthService,
  secure: boolean,
  environment: "development" | "demo" | "production",
  publicOrigin?: string,
  logoStore?: LogoStore,
  fileStorage?: FileStorage,
  occurrenceAi?: OccurrenceAiProvider,
) {
  await app.register(cookie);
  await app.register(rateLimit, {
    global: false,
    errorResponseBuilder: () => ({
      statusCode: 429,
      code: "RATE_LIMITED",
      message: "RATE_LIMITED",
    }),
  });
  app.decorateRequest("auth", null);
  app.addHook("onError", async (request, _reply, error) => {
    const login = request.method === "POST" && request.url.split("?")[0] === "/api/auth/login";
    const alreadyAudited = error instanceof ApiError && error.code === "INVALID_CREDENTIALS";
    if (
      login &&
      !alreadyAudited &&
      (error instanceof ZodError || (error.statusCode && error.statusCode < 500))
    ) {
      await logAudit(auth.db, {
        actor: null,
        action: "auth.login_failed",
        entity: "auth",
        meta: { reason: error.statusCode === 429 ? "blocked" : "invalid_credentials" },
      });
    }
  });
  app.addHook("onRequest", async (request, reply) => {
    const path = request.url.split("?")[0] ?? "";
    if (!path.startsWith("/api/") && path !== "/api") return;
    reply.header("Cache-Control", "no-store");
    if (
      request.method === "GET" &&
      (path === "/api/public/config" || /^\/api\/verify\/[^/]+$/.test(path))
    )
      return;
    const login = path === "/api/auth/login" && request.method === "POST";
    if (!login) {
      request.auth = await auth.authenticate(request.cookies.session);
      if (!request.auth) throw new ApiError(401, "UNAUTHENTICATED");
    }
    if (!["GET", "HEAD", "OPTIONS"].includes(request.method)) {
      const expected = login ? "login" : csrfToken(request.auth?.token ?? "");
      const provided = request.headers["x-csrf-token"];
      const supplied = Buffer.from(typeof provided === "string" ? provided : "");
      const expectedBytes = Buffer.from(expected);
      if (supplied.length !== expectedBytes.length || !timingSafeEqual(supplied, expectedBytes))
        throw new ApiError(403, "CSRF_REQUIRED");
    }
    if (
      request.auth?.user.mustChangePassword &&
      !["/api/auth/me", "/api/auth/password", "/api/auth/logout"].includes(path)
    ) {
      throw new ApiError(403, "PASSWORD_CHANGE_REQUIRED");
    }
  });
  registerAuthRoutes(app, auth, secure);
  registerUserRoutes(app, new UserService(auth.db));
  registerOccurrenceRoutes(app, auth.db, auth.now);
  registerDashboardRoutes(app, auth.db, auth.now);
  if (fileStorage)
    registerOperationsRoutes(
      app,
      new PrivacyService(auth.db, fileStorage, auth.now),
      new OperationsService(auth.db, auth.now),
    );
  registerOccurrenceAssistantRoutes(
    app,
    new OccurrenceAiService(auth.db, occurrenceAi, environment),
  );
  registerStudentRoutes(app, auth.db);
  registerStudentManagement(app, auth.db);
  if (fileStorage) {
    const certificates = new CertificateService(auth.db, fileStorage, auth.now);
    registerCertificateRoutes(app, certificates);
    registerSyncRoutes(app, auth.db, certificates, auth.now);
  }
  registerDocumentRoutes(
    app,
    new DocumentService(auth.db, environment, publicOrigin, auth.now, logoStore),
  );
  app.get("/api/public/config", async () => ({ environment }));
  app.all("/api/*", (_request, reply) => reply.callNotFound());
  app.all("/api", (_request, reply) => reply.callNotFound());
}
