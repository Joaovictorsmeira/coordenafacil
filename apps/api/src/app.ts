import { readFile } from "node:fs/promises";
import { join } from "node:path";
import type { Writable } from "node:stream";
import type { Health } from "@coordenafacil/shared";
import helmet from "@fastify/helmet";
import fastifyStatic from "@fastify/static";
import Fastify, { LogController } from "fastify";
import { ZodError } from "zod";
import { registerAuthentication } from "./auth/plugin.ts";
import { AuthService } from "./auth/service.ts";
import { readAuthSecret, type readConfig } from "./config.ts";
import { connectDatabase } from "./db/connection.ts";
import { ApiError } from "./errors.ts";
import { loggerOptions } from "./logger.ts";
import { createLogoStore } from "./modules/documents/logo-store.ts";
import {
  createGroqProvider,
  type OccurrenceAiProvider,
} from "./modules/occurrence-assistant/provider.ts";
import { createFileStorage, type FileStorage } from "./storage/file-storage.ts";

type AppEnvironment = ReturnType<typeof readConfig>["APP_ENV"];
export function buildApp(
  environment: AppEnvironment,
  webRoot?: string,
  options: {
    auth?: AuthService;
    logStream?: Writable;
    input?: NodeJS.ProcessEnv;
    fileStorage?: FileStorage;
    occurrenceAi?: OccurrenceAiProvider;
  } = {},
) {
  const app = Fastify({
    bodyLimit: 16384,
    trustProxy: environment === "development" ? false : (_address: string, hop: number) => hop < 1,
    logController: new LogController({ disableRequestLogging: true }),
    logger: { ...loggerOptions, ...(options.logStream ? { stream: options.logStream } : {}) },
  });
  app.setErrorHandler((error, _request, reply) => {
    if (error instanceof ZodError)
      return reply.code(400).send({ code: "INVALID_INPUT", message: "INVALID_INPUT" });
    const status =
      error instanceof ApiError
        ? error.statusCode
        : error &&
            typeof error === "object" &&
            "statusCode" in error &&
            typeof error.statusCode === "number" &&
            error.statusCode < 500
          ? error.statusCode
          : 500;
    const code =
      error instanceof ApiError
        ? error.code
        : status === 429
          ? "RATE_LIMITED"
          : status < 500
            ? "INVALID_REQUEST"
            : "INTERNAL_ERROR";
    if (status === 500) app.log.error({ code }, "Request failed");
    return reply.code(status).send({ code, message: code });
  });
  app.setNotFoundHandler((_request, reply) =>
    reply.code(404).send({ code: "NOT_FOUND", message: "Resource not found" }),
  );
  app.register(async (secured) => {
    await secured.register(helmet, {
      contentSecurityPolicy: { directives: { imgSrc: ["'self'", "data:", "blob:"] } },
    });
    let auth = options.auth;
    if (!auth) {
      const input = options.input ?? process.env;
      const connection = connectDatabase({
        ...input,
        APP_ENV: environment,
        DATABASE_URL:
          input.DATABASE_URL ??
          (environment === "development"
            ? "postgresql://coordenafacil:local_dev@127.0.0.1:5432/coordenafacil_dev"
            : undefined),
      });
      auth = new AuthService(connection.db, readAuthSecret({ ...input, APP_ENV: environment }));
      secured.addHook("onClose", () => connection.client.end());
    }
    const input = options.input ?? process.env;
    await registerAuthentication(
      secured,
      auth,
      environment !== "development",
      environment,
      input.PUBLIC_BASE_URL ?? input.RENDER_EXTERNAL_URL,
      createLogoStore(environment, input),
      options.fileStorage ?? createFileStorage(environment, input),
      options.occurrenceAi ?? createGroqProvider(input),
    );
    secured.get("/health", async (): Promise<Health> => ({ status: "ok" }));
    if (webRoot) {
      const template = await readFile(join(webRoot, "index.html"), "utf8");
      const html = template.replace('data-app-env="development"', `data-app-env="${environment}"`);
      secured.get("/index.html", (_request, reply) =>
        reply.type("text/html").header("Cache-Control", "no-store").send(html),
      );
      await secured.register(fastifyStatic, {
        root: join(webRoot, "assets"),
        prefix: "/assets/",
        immutable: true,
        maxAge: "1y",
      });
      for (const asset of ["sw.js", "manifest.webmanifest", "app-icon.svg", "modelo-alunos.csv"]) {
        secured.get(`/${asset}`, (_request, reply) =>
          reply
            .header("Cache-Control", "no-store")
            .sendFile(asset, webRoot, { cacheControl: false }),
        );
      }
      secured.get("/*", (request, reply) => {
        const path = request.url.split("?", 1)[0] ?? "/";
        if (
          path === "/api" ||
          path.startsWith("/api/") ||
          path === "/health" ||
          path.startsWith("/health/") ||
          path.includes(".")
        )
          return reply.callNotFound();
        return reply.type("text/html").header("Cache-Control", "no-store").send(html);
      });
    }
  });
  return app;
}
