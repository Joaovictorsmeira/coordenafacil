import { resolve } from "node:path";
import { createBackup, restoreBackup } from "../apps/api/src/maintenance/backup.ts";
import {
  LocalBackupStorage,
  SupabaseBackupStorage,
} from "../apps/api/src/maintenance/backup-storage.ts";

try {
  const restoring = process.argv[2] === "restore",
    path = process.argv[3];
  if (!path || !["backup", "restore"].includes(process.argv[2] ?? ""))
    throw new Error("BACKUP_ARGUMENT_REQUIRED");
  const url = restoring ? process.env.RESTORE_DATABASE_URL : process.env.DATABASE_URL;
  if (!url) throw new Error("BACKUP_DATABASE_REQUIRED");
  if (restoring && url === process.env.DATABASE_URL)
    throw new Error("RESTORE_SEPARATE_DATABASE_REQUIRED");
  const localRoot = restoring
    ? process.env.RESTORE_STORAGE_DIRECTORY
    : process.env.BACKUP_STORAGE_DIRECTORY;
  const storage = localRoot
    ? new LocalBackupStorage(resolve(localRoot))
    : new SupabaseBackupStorage(
        new URL(process.env.SUPABASE_URL ?? ""),
        process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY || "",
        {
          certificates: restoring
            ? process.env.RESTORE_CERTIFICATE_BUCKET
            : process.env.SUPABASE_CERTIFICATE_BUCKET,
          "school-logos": restoring
            ? process.env.RESTORE_LOGO_BUCKET
            : process.env.SUPABASE_STORAGE_BUCKET,
        },
      );
  const common = {
    url,
    storage,
    password: process.env.BACKUP_PASSPHRASE ?? "",
    applicationStopped: process.env.BACKUP_APPLICATION_STOPPED === "yes",
    ...(process.env.BACKUP_PG_CONTAINER ? { container: process.env.BACKUP_PG_CONTAINER } : {}),
  };
  if (restoring) await restoreBackup({ ...common, source: resolve(path) });
  else await createBackup({ ...common, destination: resolve(path) });
  console.info(
    restoring
      ? "Restauração concluída em destino separado. Confira o roteiro antes de abrir o aplicativo."
      : "Backup criptografado concluído.",
  );
} catch {
  console.error(
    "Operação não concluída. Confira configuração, destinos vazios, chave, manutenção e ferramentas PostgreSQL. Nenhum destino existente deve ser reutilizado após uma restauração parcial.",
  );
  process.exitCode = 1;
}
