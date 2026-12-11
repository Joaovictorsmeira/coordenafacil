import { publicUserSchema } from "@coordenafacil/shared";
import { z } from "zod";

export const sessionSchema = z.strictObject({
  user: publicUserSchema,
  csrfToken: z.string(),
  expiresAt: z.iso.datetime(),
  idleExpiresAt: z.iso.datetime(),
});
export type Session = z.infer<typeof sessionSchema>;
export const environmentSchema = z.strictObject({
  environment: z.enum(["development", "demo", "production"]),
});
export class HttpError extends Error {
  code: string;
  status: number;
  constructor(code: string, status = 0) {
    super(code);
    this.code = code;
    this.status = status;
  }
}
let csrf = "login";
let expired: () => void = () => {};
export function setSessionToken(token: string) {
  csrf = token;
}
export function onExpired(callback: () => void) {
  expired = callback;
}
export async function http<T>(
  path: string,
  schema: z.ZodType<T>,
  body?: unknown,
  signal?: AbortSignal,
) {
  let response: Response;
  try {
    response = await fetch(path, {
      method: body === undefined ? "GET" : "POST",
      credentials: "same-origin",
      cache: "no-store",
      headers:
        body === undefined
          ? { "x-occurrence-review": "1" }
          : {
              "Content-Type": "application/json",
              "x-occurrence-review": "1",
              "x-csrf-token": path === "/api/auth/login" ? "login" : csrf,
            },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
      ...(signal ? { signal } : {}),
    });
  } catch (error) {
    if (signal?.aborted) throw error;
    throw new HttpError("NETWORK");
  }
  if (!response.ok) {
    const parsed = z
      .object({ code: z.string() })
      .safeParse(await response.json().catch(() => null));
    const code = parsed.success ? parsed.data.code : "INTERNAL_ERROR";
    if (response.status === 401 && path !== "/api/auth/login") expired();
    throw new HttpError(code, response.status);
  }
  if (response.status === 204) return schema.parse(undefined);
  return schema.parse(await response.json());
}
export const codeOf = (error: unknown) =>
  error instanceof HttpError ? error.code : "INTERNAL_ERROR";

export async function downloadDocument(id: string) {
  return downloadPrivateFile(`/api/documents/${id}/pdf`, `documento-${id}.pdf`);
}
export async function downloadPrivateFile(path: string, fallback: string) {
  let response: Response;
  try {
    response = await fetch(path, {
      credentials: "same-origin",
      cache: "no-store",
    });
  } catch {
    throw new HttpError("NETWORK");
  }
  if (!response.ok) {
    if (response.status === 401) expired();
    const value = z.object({ code: z.string() }).safeParse(await response.json().catch(() => null));
    throw new HttpError(value.success ? value.data.code : "INTERNAL_ERROR", response.status);
  }
  const url = URL.createObjectURL(await response.blob());
  const anchor = document.createElement("a");
  anchor.href = url;
  const filename = /filename="([a-z0-9.-]+)"/i.exec(
    response.headers.get("content-disposition") ?? "",
  )?.[1];
  anchor.download = filename ?? fallback;
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}
