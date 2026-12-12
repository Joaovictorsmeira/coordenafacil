import { spawn } from "node:child_process";
import { createHash, randomUUID } from "node:crypto";
import { createReadStream, createWriteStream } from "node:fs";
import { chmod, mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve, sep } from "node:path";
import { pipeline } from "node:stream/promises";
import postgres from "postgres";
import { z } from "zod";
import { decryptArchive, encryptArchive, hashFile } from "./backup-archive.ts";
import { type BackupStorage, backupObjectSchema } from "./backup-storage.ts";

type PgOptions = { url: string; container?: string };
async function cleanupTemporary(directory: string) {
  const target = resolve(directory),
    root = resolve(tmpdir());
  if (!target.startsWith(`${root}${sep}coordenafacil-`)) throw new Error("INVALID_TEMPORARY_PATH");
  await rm(target, { recursive: true, force: true });
}
async function dockerFile(args: string[]) {
  const child = spawn("docker", args, { windowsHide: true, stdio: "ignore" });
  await new Promise<void>((resolve, reject) => {
    child.once("error", () => reject(new Error("PG_TOOLS_UNAVAILABLE")));
    child.once("close", (code) =>
      code === 0 ? resolve() : reject(new Error("PG_TOOLS_UNAVAILABLE")),
    );
  });
}
async function pg(
  options: PgOptions,
  mode: "dump" | "restore" | "list",
  path: string,
  listPath?: string,
) {
  const url = new URL(options.url);
  if (!["postgres:", "postgresql:"].includes(url.protocol))
    throw new Error("INVALID_BACKUP_DATABASE");
  const local = ["127.0.0.1", "localhost", "[::1]"].includes(url.hostname);
  if (options.container && !local) throw new Error("LOCAL_BACKUP_CONTAINER_REQUIRED");
  const variables = {
    PGHOST: options.container ? "127.0.0.1" : url.hostname,
    PGPORT: url.port || "5432",
    PGUSER: decodeURIComponent(url.username),
    PGPASSWORD: decodeURIComponent(url.password),
    PGDATABASE: decodeURIComponent(url.pathname.slice(1)),
    PGSSLMODE: local ? "disable" : "require",
  };
  const command = mode === "dump" ? "pg_dump" : "pg_restore",
    args =
      mode === "dump"
        ? [
            "--format=custom",
            "--no-owner",
            "--no-privileges",
            "--schema=public",
            "--schema=drizzle",
            "--schema=extensions",
          ]
        : mode === "list"
          ? ["--list"]
          : [
              "--exit-on-error",
              "--single-transaction",
              "--no-owner",
              "--no-privileges",
              "--dbname",
              variables.PGDATABASE,
            ];
  const remoteList =
    options.container && mode === "restore" && listPath
      ? `/tmp/coordenafacil-restore-${randomUUID()}.list`
      : undefined;
  if (remoteList && options.container && listPath)
    await dockerFile(["cp", listPath, `${options.container}:${remoteList}`]);
  if (mode === "restore" && listPath) args.push("--use-list", remoteList ?? listPath);
  const child = options.container
    ? spawn(
        "docker",
        [
          "exec",
          "-i",
          ...Object.keys(variables).flatMap((name) => ["--env", name]),
          options.container,
          command,
          ...args,
        ],
        {
          env: { ...process.env, ...variables },
          windowsHide: true,
          stdio: ["pipe", "pipe", "pipe"],
        },
      )
    : spawn(command, args, {
        env: { ...process.env, ...variables },
        windowsHide: true,
        stdio: ["pipe", "pipe", "pipe"],
      });
  child.stderr.resume(); // Error text can contain connection details; never forward it.
  const finished = new Promise<void>((resolve, reject) => {
    child.once("error", () => reject(new Error("PG_TOOLS_UNAVAILABLE")));
    child.once("close", (code) =>
      code === 0 ? resolve() : reject(new Error("BACKUP_DATABASE_COMMAND_FAILED")),
    );
  });
  const copied: Promise<unknown>[] = [finished];
  if (mode === "dump") child.stdin.end();
  else copied.push(pipeline(createReadStream(path), child.stdin));
  const output = mode === "dump" ? path : mode === "list" ? listPath : undefined;
  if (output)
    copied.push(pipeline(child.stdout, createWriteStream(output, { flags: "wx", mode: 0o600 })));
  else child.stdout.resume();
  try {
    const results = await Promise.allSettled(copied);
    if (results.some((r) => r.status === "rejected"))
      throw new Error("BACKUP_DATABASE_COMMAND_FAILED");
  } finally {
    if (remoteList && options.container)
      await dockerFile(["exec", options.container, "rm", "--", remoteList]);
  }
}
const manifestSchema = z.strictObject({
  version: z.literal(1),
  at: z.iso.datetime(),
  extensions: z.array(
    z.strictObject({
      name: z.enum(["pg_trgm", "unaccent"]),
      schema: z.string().regex(/^[a-z_][a-z0-9_]*$/),
    }),
  ),
  objects: z.array(
    backupObjectSchema.extend({
      file: z.string().regex(/^objects\/[0-9]{1,8}\.bin$/),
      sha256: z.string().regex(/^[a-f0-9]{64}$/),
    }),
  ),
});
export async function createBackup(
  options: PgOptions & {
    storage: BackupStorage;
    destination: string;
    password: string;
    applicationStopped: boolean;
  },
) {
  if (!options.applicationStopped) throw new Error("BACKUP_MAINTENANCE_REQUIRED");
  z.string().min(16).max(1024).parse(options.password);
  const directory = await mkdtemp(join(tmpdir(), "coordenafacil-backup-"));
  await chmod(directory, 0o700);
  const db = postgres(options.url, { max: 1, onnotice: () => {} });
  try {
    const jobs = await db`SELECT count(*)::int AS count FROM storage_deletions`;
    if (jobs[0]?.count) throw new Error("BACKUP_PENDING_ERASURES");
    const extensions =
      await db`SELECT e.extname AS name,n.nspname AS schema FROM pg_extension e JOIN pg_namespace n ON n.oid=e.extnamespace WHERE e.extname IN ('pg_trgm','unaccent') ORDER BY e.extname`;
    await pg(options, "dump", join(directory, "database.dump"));
    await mkdir(join(directory, "objects"));
    const objects = [];
    const expected = await db`SELECT storage_key,sha256,mime FROM files`;
    for (const [index, source] of (await options.storage.list()).entries()) {
      const known =
        source.group === "certificates"
          ? expected.find((r) => r.storage_key === source.key)
          : undefined;
      const object = known ? backupObjectSchema.parse({ ...source, mime: known.mime }) : source;
      const bytes = await options.storage.get(object),
        file = `objects/${index}.bin`;
      await writeFile(join(directory, file), bytes, { flag: "wx", mode: 0o600 });
      objects.push({ ...object, file, sha256: createHash("sha256").update(bytes).digest("hex") });
    }
    for (const row of expected)
      if (
        !objects.some(
          (o) => o.group === "certificates" && o.key === row.storage_key && o.sha256 === row.sha256,
        )
      )
        throw new Error("BACKUP_REFERENCED_FILE_MISSING");
    const logos =
      await db`SELECT value->'logo' AS logo FROM settings WHERE key='document_settings' UNION ALL SELECT payload->'school'->'logo' AS logo FROM issued_documents`;
    for (const row of logos) {
      const logo = z.object({ id: z.uuid(), sha256: z.string() }).safeParse(row.logo);
      if (
        logo.success &&
        !objects.some(
          (o) =>
            o.group === "school-logos" &&
            o.key === `${logo.data.id}.png` &&
            o.sha256 === logo.data.sha256,
        )
      )
        throw new Error("BACKUP_REFERENCED_FILE_MISSING");
    }
    const manifest = manifestSchema.parse({
      version: 1,
      at: new Date().toISOString(),
      extensions,
      objects,
    });
    await writeFile(join(directory, "manifest.json"), JSON.stringify(manifest), { mode: 0o600 });
    await encryptArchive(
      directory,
      ["manifest.json", "database.dump", ...objects.map((o) => o.file)],
      options.destination,
      options.password,
    );
    return { objects: objects.length };
  } finally {
    await db.end();
    await cleanupTemporary(directory);
  }
}
export async function restoreBackup(
  options: PgOptions & {
    storage: BackupStorage;
    source: string;
    password: string;
    applicationStopped: boolean;
  },
) {
  if (!options.applicationStopped) throw new Error("BACKUP_MAINTENANCE_REQUIRED");
  z.string().min(16).max(1024).parse(options.password);
  const directory = await mkdtemp(join(tmpdir(), "coordenafacil-restore-"));
  await chmod(directory, 0o700);
  const db = postgres(options.url, { max: 1, onnotice: () => {} });
  try {
    const names = await decryptArchive(options.source, directory, options.password),
      manifest = manifestSchema.parse(
        JSON.parse(await readFile(join(directory, "manifest.json"), "utf8")),
      );
    const expected = new Set([
      "manifest.json",
      "database.dump",
      ...manifest.objects.map((o) => o.file),
    ]);
    if (expected.size !== names.size || [...names].some((n) => !expected.has(n)))
      throw new Error("INVALID_BACKUP");
    if ((await db`SELECT tablename FROM pg_tables WHERE schemaname IN ('public','drizzle')`).length)
      throw new Error("RESTORE_EMPTY_DATABASE_REQUIRED");
    if ((await options.storage.list()).length) throw new Error("RESTORE_EMPTY_STORAGE_REQUIRED");
    for (const extension of manifest.extensions) {
      await db.unsafe(`CREATE SCHEMA IF NOT EXISTS "${extension.schema}"`);
      await db.unsafe(
        `CREATE EXTENSION IF NOT EXISTS "${extension.name}" WITH SCHEMA "${extension.schema}"`,
      );
    }
    for (const object of manifest.objects)
      if ((await hashFile(join(directory, object.file))) !== object.sha256)
        throw new Error("INVALID_BACKUP");
    // Target stays isolated until every step succeeds; never point this command at a live app.
    const toc = join(directory, "restore.list"),
      dump = join(directory, "database.dump");
    await pg(options, "list", dump, toc);
    const existingSchemas = new Set(["public", ...manifest.extensions.map((e) => e.schema)]);
    const entries = (await readFile(toc, "utf8")).split("\n").filter((line) => {
      const schema = /^\d+;\s+\d+\s+\d+\s+SCHEMA - (\S+) /.exec(line)?.[1];
      return !schema || !existingSchemas.has(schema);
    });
    await writeFile(toc, entries.join("\n"), { mode: 0o600 });
    await pg(options, "restore", dump, toc);
    for (const entry of manifest.objects) {
      const value = backupObjectSchema.parse({
        group: entry.group,
        key: entry.key,
        mime: entry.mime,
      });
      await options.storage.put(value, await readFile(join(directory, entry.file)));
    }
    return { objects: manifest.objects.length };
  } finally {
    await db.end();
    await cleanupTemporary(directory);
  }
}
