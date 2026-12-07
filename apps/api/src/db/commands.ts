import { execFileSync } from "node:child_process";
import { readConfig, readDatabaseUrl } from "../config.ts";
import { connectDatabase } from "./connection.ts";
import { migrateDatabase } from "./migrate.ts";
import { seedDemo, seedReference } from "./seed.ts";

export async function databaseCommand(action: string | undefined, input: NodeJS.ProcessEnv) {
  const config = readConfig(input);
  if (action === "admin")
    throw new Error("A criação de contas ficará disponível com o módulo de usuários.");
  if (action === "seed" && config.APP_ENV === "production")
    throw new Error("Seed fictício recusado em produção.");
  if (action === "reset" && config.APP_ENV !== "development")
    throw new Error("Reset permitido somente em desenvolvimento.");
  if (!["migrate", "reference", "seed", "reset"].includes(action ?? ""))
    throw new Error("Comando de banco desconhecido.");
  if (action === "reset") {
    const endpoint =
      input.DOCKER_HOST ||
      execFileSync("docker", ["context", "inspect", "--format", "{{.Endpoints.docker.Host}}"], {
        encoding: "utf8",
      }).trim();
    if (!endpoint.startsWith("unix:///") && !endpoint.startsWith("npipe:////./pipe/"))
      throw new Error("O reset exige um serviço Docker local.");
    const target = new URL(readDatabaseUrl(input));
    if (target.port && target.port !== "5432") throw new Error("Local database required");
    execFileSync(
      "docker",
      [
        "--host",
        endpoint,
        "compose",
        "exec",
        "-T",
        "db",
        "psql",
        "-X",
        "-v",
        "ON_ERROR_STOP=1",
        "-U",
        "coordenafacil",
        "-d",
        "postgres",
        "-c",
        "DROP DATABASE IF EXISTS coordenafacil_dev",
        "-c",
        "CREATE DATABASE coordenafacil_dev",
      ],
      { stdio: "ignore" },
    );
  }
  const { db, client } = connectDatabase(input);
  try {
    if (action === "migrate" || action === "reset") await migrateDatabase(db);
    if (action === "reference" || action === "reset") await seedReference(db);
    if (action === "seed") await seedDemo(db, config.APP_ENV);
  } finally {
    await client.end();
  }
  console.info("Comando de banco concluído.");
}
