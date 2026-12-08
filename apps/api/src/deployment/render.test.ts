import { readFile } from "node:fs/promises";
import { expect, it } from "vitest";
import { parse } from "yaml";
import { z } from "zod";

it("declares one demo service with pinned tools, private storage and external secrets", async () => {
  const blueprint = z
    .strictObject({
      services: z
        .array(
          z.strictObject({
            type: z.literal("web"),
            name: z.string(),
            runtime: z.literal("node"),
            plan: z.literal("free"),
            region: z.literal("virginia"),
            buildCommand: z.string(),
            startCommand: z.literal("node apps/api/dist/server.js"),
            healthCheckPath: z.literal("/health"),
            autoDeployTrigger: z.literal("off"),
            envVars: z.array(
              z.union([
                z.strictObject({ key: z.string(), value: z.string() }),
                z.strictObject({ key: z.string(), sync: z.literal(false) }),
              ]),
            ),
          }),
        )
        .length(1),
    })
    .parse(parse(await readFile(new URL("../../../../render.yaml", import.meta.url), "utf8")));
  const service = blueprint.services[0];
  if (!service) throw new Error("Missing service");
  expect(service.buildCommand).toBe(
    "npm install --global pnpm@10.34.9 && pnpm install --frozen-lockfile --prod=false && pnpm build",
  );
  const values = Object.fromEntries(
    service.envVars.map((v) => [v.key, "value" in v ? v.value : null]),
  );
  expect(values).toEqual({
    NODE_VERSION: "26",
    NODE_ENV: "production",
    APP_ENV: "demo",
    HOST: "0.0.0.0",
    STORAGE_DRIVER: "supabase",
    DATABASE_URL: null,
    AUTH_SECRET: null,
  });
  expect(new Set(service.envVars.map((v) => v.key)).size).toBe(service.envVars.length);
});
