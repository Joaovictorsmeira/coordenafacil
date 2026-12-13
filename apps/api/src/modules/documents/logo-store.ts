import { createHash, randomUUID } from "node:crypto";
import { mkdir, readFile, unlink, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { z } from "zod";
import { ApiError } from "../../errors.ts";

export interface LogoStore {
  put(id: string, bytes: Buffer): Promise<void>;
  get(id: string): Promise<Buffer>;
  remove(id: string): Promise<void>;
}
export const logoDigest = (bytes: Buffer) => createHash("sha256").update(bytes).digest("hex");
export async function storeLogo(store: LogoStore, bytes: Buffer) {
  const id = randomUUID();
  await store.put(id, bytes);
  return { id, sha256: logoDigest(bytes) };
}
class LocalLogoStore implements LogoStore {
  constructor(private directory: string) {}
  private path(id: string) {
    return join(this.directory, `${z.uuid().parse(id)}.png`);
  }
  async put(id: string, bytes: Buffer) {
    await mkdir(this.directory, { recursive: true });
    await writeFile(this.path(id), bytes, { flag: "wx" });
  }
  async get(id: string) {
    return readFile(this.path(id));
  }
  async remove(id: string) {
    await unlink(this.path(id));
  }
}
export class SupabaseLogoStore implements LogoStore {
  constructor(
    private origin: URL,
    private key: string,
    private bucket: string,
    private fetcher: typeof fetch = fetch,
  ) {}
  private async request(path: string, method: string, bytes?: Buffer) {
    let response: Response;
    try {
      response = await this.fetcher(new URL(`/storage/v1/${path}`, this.origin), {
        method,
        redirect: "error",
        signal: AbortSignal.timeout(15000),
        headers: {
          apikey: this.key,
          Authorization: `Bearer ${this.key}`,
          ...(bytes ? { "Content-Type": "image/png", "x-upsert": "false" } : {}),
        },
        ...(bytes ? { body: new Uint8Array(bytes) } : {}),
      });
    } catch {
      throw new ApiError(503, "DOCUMENT_STORAGE_UNAVAILABLE");
    }
    if (!response.ok) throw new ApiError(503, "DOCUMENT_STORAGE_UNAVAILABLE");
    return response;
  }
  private object(id: string) {
    return `${this.bucket}/school-logos/${z.uuid().parse(id)}.png`;
  }
  private async assertPrivate() {
    const response = await this.request(`bucket/${this.bucket}`, "GET");
    const config = z
      .object({ public: z.literal(false) })
      .safeParse(await response.json().catch(() => null));
    if (!config.success) throw new ApiError(503, "DOCUMENT_STORAGE_PRIVATE_REQUIRED");
  }
  async put(id: string, bytes: Buffer) {
    await this.assertPrivate();
    await this.request(`object/${this.object(id)}`, "POST", bytes);
  }
  async get(id: string) {
    await this.assertPrivate();
    const response = await this.request(`object/authenticated/${this.object(id)}`, "GET");
    const reader = response.body?.getReader();
    if (!reader) throw new ApiError(503, "DOCUMENT_STORAGE_UNAVAILABLE");
    const chunks: Buffer[] = [];
    let size = 0;
    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        size += value.byteLength;
        if (size > 128000) {
          await reader.cancel();
          throw new ApiError(503, "DOCUMENT_STORAGE_UNAVAILABLE");
        }
        chunks.push(Buffer.from(value));
      }
    } catch {
      throw new ApiError(503, "DOCUMENT_STORAGE_UNAVAILABLE");
    }
    return Buffer.concat(chunks);
  }
  async remove(id: string) {
    await this.request(`object/${this.object(id)}`, "DELETE");
  }
}
export function createLogoStore(
  environment: "development" | "demo" | "production",
  input: NodeJS.ProcessEnv,
): LogoStore {
  if (environment === "development")
    return new LocalLogoStore(join(process.cwd(), "uploads", "school-logos"));
  const parsed = z
    .object({
      SUPABASE_URL: z.url(),
      SUPABASE_SERVICE_ROLE_KEY: z.string().min(30),
      SUPABASE_STORAGE_BUCKET: z.string().regex(/^[a-z0-9][a-z0-9-]{1,62}$/),
    })
    .safeParse(input);
  let serviceRole = false;
  try {
    serviceRole =
      JSON.parse(
        Buffer.from(input.SUPABASE_SERVICE_ROLE_KEY?.split(".")[1] ?? "", "base64url").toString(
          "utf8",
        ),
      ).role === "service_role";
  } catch {
    /* Invalid or public keys must not enable storage. */
  }
  if (parsed.success && serviceRole) {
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
      return new SupabaseLogoStore(
        url,
        parsed.data.SUPABASE_SERVICE_ROLE_KEY,
        parsed.data.SUPABASE_STORAGE_BUCKET,
      );
  }
  const unavailable = async (): Promise<never> => {
    throw new ApiError(409, "DOCUMENT_STORAGE_REQUIRED");
  };
  return { put: unavailable, get: unavailable, remove: unavailable };
}
