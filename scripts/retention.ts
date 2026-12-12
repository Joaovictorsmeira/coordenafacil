import { runRetention } from "../apps/api/src/maintenance/retention-command.ts";

try {
  console.info(await runRetention(process.env, process.argv[2] === "--execute"));
} catch {
  console.error(
    "Rotina não concluída. Confira configuração, conta da direção e prazo aprovado; nenhuma credencial deve ser enviada na conversa.",
  );
  process.exitCode = 1;
}
