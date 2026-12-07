import { databaseCommand } from "../apps/api/src/db/commands.ts";
import { ApiError } from "../apps/api/src/errors.ts";

try {
  await databaseCommand(process.argv[2], process.env);
} catch (error) {
  const messages = [
    "Seed fictício recusado em produção.",
    "Reset permitido somente em desenvolvimento.",
    "O reset exige um serviço Docker local.",
    "A criação de contas ficará disponível com o módulo de usuários.",
    "Invalid database configuration",
    "Local database required",
  ];
  const message = error instanceof Error ? error.message : "";
  console.error(
    error instanceof ApiError
      ? error.code
      : messages.includes(message)
        ? message
        : "Falha no comando de banco. Verifique o ambiente e a conexão.",
  );
  process.exitCode = 1;
}
