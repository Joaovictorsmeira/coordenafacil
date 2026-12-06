import { start } from "./start.ts";

await start({ ...process.env, APP_ENV: process.env.APP_ENV ?? "development" });
