import { readFile } from "node:fs/promises";
import { join } from "node:path";
import type { Health } from "@coordenafacil/shared";
import fastifyStatic from "@fastify/static";
import Fastify from "fastify";
import type { readConfig } from "./config.ts";

type AppEnvironment = ReturnType<typeof readConfig>["APP_ENV"];

export function buildApp(environment: AppEnvironment, webRoot?: string) {
  const app = Fastify();
  app.get("/health", async (): Promise<Health> => ({ status: "ok" }));
  app.setNotFoundHandler((_request, reply) =>
    reply.code(404).send({ code: "NOT_FOUND", message: "Resource not found" }),
  );

  if (webRoot) {
    app.register(async (web) => {
      const template = await readFile(join(webRoot, "index.html"), "utf8");
      const html = template.replace('data-app-env="development"', `data-app-env="${environment}"`);
      await web.register(fastifyStatic, {
        root: join(webRoot, "assets"),
        prefix: "/assets/",
        immutable: true,
        maxAge: "1y",
      });
      web.get("/*", (request, reply) => {
        const path = request.url.split("?", 1)[0] ?? "/";
        if (path === "/api" || path.startsWith("/api/") || path.includes(".")) {
          return reply.callNotFound();
        }
        return reply.type("text/html").header("Cache-Control", "no-store").send(html);
      });
    });
  }
  return app;
}
