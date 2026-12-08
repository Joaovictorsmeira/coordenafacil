import { checkSupabaseExposure, ExposureError } from "../apps/api/src/deployment/exposure.ts";

try {
  const result = await checkSupabaseExposure(process.env);
  console.info(
    `Exposição verificada. ${result.checkedTables} tabelas inacessíveis pela chave pública.`,
  );
} catch (error) {
  console.error(
    error instanceof ExposureError
      ? `Verificação falhou: ${error.code}${error.table ? ` (${error.table})` : ""}.`
      : "Não foi possível concluir a verificação de exposição.",
  );
  process.exitCode = 1;
}
