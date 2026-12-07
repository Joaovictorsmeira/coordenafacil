import { execFileSync } from "node:child_process";
import { readConfig } from "../apps/api/src/config.ts";

const action = process.argv[2];
const config = readConfig(process.env);
switch (action) {
  case "migrate":
    console.info("Bloco 0: nenhuma migration disponível.");
    break;
  case "reference":
    console.info("Bloco 0: nenhum dado de referência definido.");
    break;
  case "seed":
    if (config.APP_ENV === "production") throw new Error("Seed fictício recusado em produção.");
    console.info("Bloco 0: nenhum conjunto de dados fictícios definido.");
    break;
  case "reset": {
    if (config.APP_ENV !== "development")
      throw new Error("Reset permitido somente em desenvolvimento.");
    // Only the project's local Compose service can be reset, even if DATABASE_URL points elsewhere.
    const endpoint =
      process.env.DOCKER_HOST ||
      execFileSync("docker", ["context", "inspect", "--format", "{{.Endpoints.docker.Host}}"], {
        encoding: "utf8",
      }).trim();
    if (!endpoint.startsWith("unix:///") && !endpoint.startsWith("npipe:////./pipe/")) {
      throw new Error("O reset exige um serviço Docker local.");
    }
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
      { stdio: "inherit" },
    );
    break;
  }
  case "admin":
    console.error("A criação de contas ficará disponível com o módulo de usuários.");
    process.exitCode = 1;
    break;
  default:
    throw new Error("Comando de banco desconhecido.");
}
