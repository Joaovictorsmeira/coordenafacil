import { readConfig } from "./config.ts";

export async function start(input: NodeJS.ProcessEnv, webRoot?: string) {
  const config = readConfig(input);
  const { buildApp } = await import("./app.ts");
  const app = buildApp(config.APP_ENV, webRoot, { input });
  const host = config.HOST ?? (config.APP_ENV === "development" ? "127.0.0.1" : "0.0.0.0");
  const address = await app.listen({ port: config.PORT, host });
  console.info(`CoordenaFácil: ${address}`);
}
