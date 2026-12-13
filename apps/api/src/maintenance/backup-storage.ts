import { mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { z } from "zod";
export const backupObjectSchema = z.strictObject({
  group: z.enum(["certificates", "school-logos"]),
  key: z.string().regex(/^[a-f0-9-]{36}(?:\.png)?$/),
  mime: z.enum(["image/jpeg", "application/pdf", "image/png"]),
});
export type BackupObject = z.infer<typeof backupObjectSchema>;
export interface BackupStorage {
  list(): Promise<BackupObject[]>;
  get(object: BackupObject): Promise<Buffer>;
  put(object: BackupObject, bytes: Buffer): Promise<void>;
}
export class LocalBackupStorage implements BackupStorage {
  constructor(private directory: string) {}
  async list() {
    const result: BackupObject[] = [];
    for (const group of ["certificates", "school-logos"] as const) {
      let entries: string[];
      try {
        entries = await readdir(join(this.directory, group));
      } catch (e) {
        if (e && typeof e === "object" && "code" in e && e.code === "ENOENT") continue;
        throw e;
      }
      for (const key of entries)
        result.push(
          backupObjectSchema.parse({
            group,
            key,
            mime: group === "school-logos" ? "image/png" : "application/pdf",
          }),
        );
    }
    return result;
  }
  get(object: BackupObject) {
    const value = backupObjectSchema.parse(object);
    return readFile(join(this.directory, value.group, value.key));
  }
  async put(object: BackupObject, bytes: Buffer) {
    const value = backupObjectSchema.parse(object);
    await mkdir(join(this.directory, value.group), { recursive: true });
    await writeFile(join(this.directory, value.group, value.key), bytes, {
      flag: "wx",
      mode: 0o600,
    });
  }
}
export class SupabaseBackupStorage implements BackupStorage {
  constructor(
    private origin: URL,
    private secret: string,
    private buckets: { certificates?: string | undefined; "school-logos"?: string | undefined },
    private fetcher: typeof fetch = fetch,
  ) {
    if (
      origin.protocol !== "https:" ||
      !/^[a-z0-9-]+\.supabase\.co$/.test(origin.hostname) ||
      origin.pathname !== "/" ||
      origin.port ||
      origin.username ||
      origin.password ||
      origin.search ||
      origin.hash
    )
      throw new Error("INVALID_BACKUP_STORAGE");
    for (const bucket of Object.values(buckets))
      if (bucket && !/^[a-z0-9][a-z0-9-]{1,62}$/.test(bucket))
        throw new Error("INVALID_BACKUP_BUCKET");
  }
  private async request(path: string, method = "GET", body?: string | Buffer, mime?: string) {
    const response = await this.fetcher(new URL(`/storage/v1/${path}`, this.origin), {
      method,
      redirect: "error",
      signal: AbortSignal.timeout(60000),
      headers: {
        apikey: this.secret,
        ...(!this.secret.startsWith("sb_secret_")
          ? { Authorization: `Bearer ${this.secret}` }
          : {}),
        ...(body ? { "Content-Type": mime ?? "application/json", "x-upsert": "false" } : {}),
      },
      ...(body ? { body: typeof body === "string" ? body : new Uint8Array(body) } : {}),
    });
    if (!response.ok) throw new Error("BACKUP_STORAGE_UNAVAILABLE");
    return response;
  }
  private bucket(object: BackupObject) {
    const value = this.buckets[object.group];
    if (!value) throw new Error("BACKUP_BUCKET_REQUIRED");
    return value;
  }
  async list() {
    const result: BackupObject[] = [];
    for (const group of ["certificates", "school-logos"] as const) {
      const bucket = this.buckets[group];
      if (!bucket) continue;
      const info = await this.request(`bucket/${bucket}`);
      z.object({ public: z.literal(false) }).parse(await info.json());
      // Buckets are dedicated to this application; unexpected root objects must not be silently omitted.
      const root = await this.request(
        `object/list/${bucket}`,
        "POST",
        JSON.stringify({ prefix: "", limit: 1000, offset: 0 }),
      );
      const roots = z.array(z.object({ name: z.string() })).parse(await root.json());
      if (roots.some((r) => r.name !== group)) throw new Error("UNEXPECTED_BACKUP_STORAGE_OBJECT");
      for (let offset = 0; ; offset += 100) {
        const response = await this.request(
          `object/list/${bucket}`,
          "POST",
          JSON.stringify({
            prefix: group,
            limit: 100,
            offset,
            sortBy: { column: "name", order: "asc" },
          }),
        );
        const rows = z
          .array(
            z.object({ name: z.string(), metadata: z.object({ mimetype: z.string() }).nullable() }),
          )
          .parse(await response.json());
        for (const row of rows)
          result.push(
            backupObjectSchema.parse({ group, key: row.name, mime: row.metadata?.mimetype }),
          );
        if (rows.length < 100) break;
        if (result.length > 100000) throw new Error("BACKUP_TOO_LARGE");
      }
    }
    return result;
  }
  async get(object: BackupObject) {
    const row = backupObjectSchema.parse(object),
      response = await this.request(
        `object/authenticated/${this.bucket(row)}/${row.group}/${row.key}`,
      );
    const reader = response.body?.getReader();
    if (!reader) throw new Error("BACKUP_STORAGE_UNAVAILABLE");
    const chunks: Buffer[] = [];
    let size = 0;
    while (true) {
      const part = await reader.read();
      if (part.done) break;
      size += part.value.byteLength;
      if (size > 50 * 1024 * 1024) {
        await reader.cancel();
        throw new Error("BACKUP_OBJECT_TOO_LARGE");
      }
      chunks.push(Buffer.from(part.value));
    }
    return Buffer.concat(chunks);
  }
  async put(object: BackupObject, bytes: Buffer) {
    const row = backupObjectSchema.parse(object);
    await this.request(
      `object/${this.bucket(row)}/${row.group}/${row.key}`,
      "POST",
      bytes,
      row.mime,
    );
  }
}
