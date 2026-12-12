import { mkdir, readFile, unlink, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { certificateFileLimit } from "@coordenafacil/shared";
import { z } from "zod";
import { ApiError } from "../errors.ts";

export type StoredMime = "image/jpeg" | "application/pdf";
export interface FileStorage {
  put(key: string, data: Buffer, mime: StoredMime): Promise<void>;
  get(key: string): Promise<Buffer>;
  remove(key: string): Promise<void>;
}
export class LocalFileStorage implements FileStorage {
  constructor(private directory: string) {}
  private path(key: string) {
    return join(this.directory, z.uuid().parse(key));
  }
  async put(key: string, data: Buffer) {
    if (!data.length || data.length > certificateFileLimit)
      throw new ApiError(400, "FILE_TOO_LARGE");
    await mkdir(this.directory, { recursive: true });
    await writeFile(this.path(key), data, { flag: "wx" });
  }
  async get(key: string) {
    const data = await readFile(this.path(key));
    if (data.length > certificateFileLimit) throw new ApiError(503, "FILE_STORAGE_UNAVAILABLE");
    return data;
  }
  async remove(key: string) {
    await unlink(this.path(key)).catch((error: unknown) => {
      if (!(error && typeof error === "object" && "code" in error && error.code === "ENOENT"))
        throw error;
    });
  }
}
export class SupabaseFileStorage implements FileStorage {
  constructor(
    private origin: URL,
    private secret: string,
    private bucket: string,
    private fetcher: typeof fetch = fetch,
  ) {}
  private async request(path: string, method: string, data?: Buffer, mime?: StoredMime) {
    try {
      const response = await this.fetcher(new URL(`/storage/v1/${path}`, this.origin), {
        method,
        redirect: "error",
        signal: AbortSignal.timeout(20000),
        headers: {
          apikey: this.secret,
          ...(!this.secret.startsWith("sb_secret_")
            ? { Authorization: `Bearer ${this.secret}` }
            : {}),
          ...(data
            ? { "Content-Type": mime ?? "application/octet-stream", "x-upsert": "false" }
            : {}),
        },
        ...(data ? { body: new Uint8Array(data) } : {}),
      });
      if (!response.ok && !(method === "DELETE" && response.status === 404)) throw new Error();
      return response;
    } catch {
      throw new ApiError(503, "FILE_STORAGE_UNAVAILABLE");
    }
  }
  private object(key: string) {
    return `${this.bucket}/certificates/${z.uuid().parse(key)}`;
  }
  private async privateBucket() {
    const response = await this.request(`bucket/${this.bucket}`, "GET");
    if (
      !z.object({ public: z.literal(false) }).safeParse(await response.json().catch(() => null))
        .success
    )
      throw new ApiError(503, "FILE_STORAGE_PRIVATE_REQUIRED");
  }
  async put(key: string, data: Buffer, mime: StoredMime) {
    if (!data.length || data.length > certificateFileLimit)
      throw new ApiError(400, "FILE_TOO_LARGE");
    await this.privateBucket();
    await this.request(`object/${this.object(key)}`, "POST", data, mime);
  }
  async get(key: string) {
    await this.privateBucket();
    const response = await this.request(`object/authenticated/${this.object(key)}`, "GET"),
      reader = response.body?.getReader();
    if (!reader) throw new ApiError(503, "FILE_STORAGE_UNAVAILABLE");
    const chunks: Buffer[] = [];
    let length = 0;
    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        length += value.byteLength;
        if (length > certificateFileLimit) {
          await reader.cancel();
          throw new Error();
        }
        chunks.push(Buffer.from(value));
      }
    } catch {
      throw new ApiError(503, "FILE_STORAGE_UNAVAILABLE");
    }
    return Buffer.concat(chunks);
  }
  async remove(key: string) {
    await this.request(`object/${this.object(key)}`, "DELETE");
  }
}
export function createFileStorage(
  environment: "development" | "demo" | "production",
  input: NodeJS.ProcessEnv,
): FileStorage {
  if ((input.STORAGE_DRIVER ?? "local") === "local" && environment === "development")
    return new LocalFileStorage(join(process.cwd(), "uploads", "certificates"));
  const secret = input.SUPABASE_SECRET_KEY || input.SUPABASE_SERVICE_ROLE_KEY;
  const parsed = z
    .object({
      SUPABASE_URL: z.url(),
      SUPABASE_CERTIFICATE_BUCKET: z.string().regex(/^[a-z0-9][a-z0-9-]{1,62}$/),
    })
    .safeParse(input);
  let validKey = /^sb_secret_[A-Za-z0-9_-]{16,}$/.test(secret ?? "");
  try {
    validKey ||= z
      .object({ role: z.literal("service_role") })
      .safeParse(
        JSON.parse(Buffer.from(secret?.split(".")[1] ?? "", "base64url").toString("utf8")),
      ).success;
  } catch {
    /* Reject public and malformed keys. */
  }
  if (input.STORAGE_DRIVER === "supabase" && parsed.success && validKey && secret) {
    const url = new URL(parsed.data.SUPABASE_URL);
    if (
      url.protocol === "https:" &&
      /^[a-z0-9-]+\.supabase\.co$/.test(url.hostname) &&
      url.pathname === "/" &&
      !url.port &&
      !url.username &&
      !url.password &&
      !url.search &&
      !url.hash
    )
      return new SupabaseFileStorage(url, secret, parsed.data.SUPABASE_CERTIFICATE_BUCKET);
  }
  const unavailable = async (): Promise<never> => {
    throw new ApiError(409, "FILE_STORAGE_REQUIRED");
  };
  return { put: unavailable, get: unavailable, remove: unavailable };
}
