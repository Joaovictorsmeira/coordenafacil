import { createCipheriv, createDecipheriv, createHash, randomBytes, scryptSync } from "node:crypto";
import { createReadStream, createWriteStream } from "node:fs";
import { appendFile, mkdir, open, stat } from "node:fs/promises";
import { join } from "node:path";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { z } from "zod";

const headerSchema = z.strictObject({
  name: z.string().regex(/^(manifest\.json|database\.dump|objects\/[0-9]{1,8}\.bin)$/),
  size: z
    .number()
    .int()
    .min(0)
    .max(100 * 1024 * 1024 * 1024),
  sha256: z.string().regex(/^[a-f0-9]{64}$/),
});
const magic = Buffer.from("CFB1");
export async function hashFile(path: string) {
  const hash = createHash("sha256");
  for await (const chunk of createReadStream(path)) hash.update(chunk);
  return hash.digest("hex");
}
function key(password: string, salt: Buffer) {
  if (password.length < 16 || password.length > 1024) throw new Error("BACKUP_PASSPHRASE_REQUIRED");
  return scryptSync(password, salt, 32);
}
export async function encryptArchive(
  directory: string,
  names: string[],
  destination: string,
  password: string,
) {
  const salt = randomBytes(16),
    iv = randomBytes(12),
    cipher = createCipheriv("aes-256-gcm", key(password, salt), iv);
  async function* pack() {
    for (const name of names) {
      const path = join(directory, name),
        info = await stat(path);
      const header = headerSchema.parse({ name, size: info.size, sha256: await hashFile(path) });
      yield Buffer.from(`${JSON.stringify(header)}\n`);
      yield* createReadStream(path);
    }
    yield Buffer.from("END\n");
  }
  const output = await open(destination, "wx", 0o600);
  try {
    await output.write(Buffer.concat([magic, salt, iv]));
  } finally {
    await output.close();
  }
  await pipeline(Readable.from(pack()), cipher, createWriteStream(destination, { flags: "a" }));
  await appendFile(destination, cipher.getAuthTag());
}
export async function decryptArchive(source: string, directory: string, password: string) {
  const input = await open(source, "r"),
    size = (await input.stat()).size,
    header = Buffer.alloc(32),
    tag = Buffer.alloc(16);
  try {
    if (size < 48) throw new Error("INVALID_BACKUP");
    await input.read(header, 0, 32, 0);
    await input.read(tag, 0, 16, size - 16);
  } finally {
    await input.close();
  }
  if (!header.subarray(0, 4).equals(magic)) throw new Error("INVALID_BACKUP");
  const decipher = createDecipheriv(
    "aes-256-gcm",
    key(password, header.subarray(4, 20)),
    header.subarray(20, 32),
  );
  decipher.setAuthTag(tag);
  const plain = join(directory, "authenticated.archive");
  // Authenticate completely before parsing any paths or touching a target database/Storage.
  await pipeline(
    createReadStream(source, { start: 32, end: size - 17 }),
    decipher,
    createWriteStream(plain, { flags: "wx", mode: 0o600 }),
  );
  const file = await open(plain, "r"),
    names = new Set<string>();
  let position = 0;
  try {
    while (true) {
      const line: number[] = [];
      while (true) {
        const byte = Buffer.alloc(1);
        if ((await file.read(byte, 0, 1, position++)).bytesRead !== 1)
          throw new Error("INVALID_BACKUP");
        if (byte[0] === 10) break;
        line.push(byte[0] ?? 0);
        if (line.length > 1024) throw new Error("INVALID_BACKUP");
      }
      const text = Buffer.from(line).toString("utf8");
      if (text === "END") break;
      const record = headerSchema.parse(JSON.parse(text));
      if (names.has(record.name) || names.size >= 100000) throw new Error("INVALID_BACKUP");
      names.add(record.name);
      const destination = join(directory, record.name);
      await mkdir(join(directory, record.name.startsWith("objects/") ? "objects" : "."), {
        recursive: true,
        mode: 0o700,
      });
      if (record.size)
        await pipeline(
          createReadStream(plain, { start: position, end: position + record.size - 1 }),
          createWriteStream(destination, { flags: "wx", mode: 0o600 }),
        );
      else {
        const empty = await open(destination, "wx", 0o600);
        await empty.close();
      }
      if (
        (await stat(destination)).size !== record.size ||
        (await hashFile(destination)) !== record.sha256
      )
        throw new Error("INVALID_BACKUP");
      position += record.size;
    }
    if (
      position !== (await file.stat()).size ||
      !names.has("manifest.json") ||
      !names.has("database.dump")
    )
      throw new Error("INVALID_BACKUP");
    return names;
  } finally {
    await file.close();
  }
}
