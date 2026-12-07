import { randomBytes } from "node:crypto";
import { argon2id, hash, verify } from "argon2";
import { ApiError } from "../errors.ts";

// Embedded baseline. Extend through a reviewed list as the password policy evolves.
const commonPasswords = new Set([
  "1234567890",
  "12345678901",
  "123456789012",
  "12345678910",
  "123456789123",
  "password123",
  "password1234",
  "passwordpassword",
  "qwerty12345",
  "qwertyuiop",
  "abcdefghij",
  "0123456789",
  "1111111111",
  "0000000000",
  "senha12345",
  "senha123456",
  "coordenafacil",
  "adminadmin",
  "administrador",
  "professor123",
  "escola12345",
  "iloveyou123",
]);
export function validatePassword(value: string) {
  const normalized = value.normalize("NFKC").toLowerCase().trim();
  if (normalized.length < 10 || value.length > 1024 || commonPasswords.has(normalized)) {
    throw new ApiError(400, "WEAK_PASSWORD");
  }
}
export function provisionalPassword() {
  return randomBytes(18).toString("base64url");
}
export async function hashPassword(value: string) {
  validatePassword(value);
  return hash(value, { type: argon2id });
}
export async function verifyPassword(encoded: string, value: string) {
  try {
    return await verify(encoded, value);
  } catch {
    return false;
  }
}
