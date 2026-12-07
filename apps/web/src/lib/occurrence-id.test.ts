import { expect, it } from "vitest";
import { z } from "zod";
import { occurrenceId } from "./occurrence-id.ts";

it("creates UUIDv7 with the supplied millisecond timestamp and fresh randomness", () => {
  const now = Date.parse("2026-12-07T12:00:00Z");
  const id = occurrenceId(now);
  expect(z.uuidv7().safeParse(id).success).toBe(true);
  expect(Number.parseInt(id.replaceAll("-", "").slice(0, 12), 16)).toBe(now);
  expect(occurrenceId(now)).not.toBe(id);
});
