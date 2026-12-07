import { describe, expect, it } from "vitest";
import { healthSchema } from "./index.ts";

describe("health contract", () => {
  it("accepts a healthy response", () => {
    expect(healthSchema.parse({ status: "ok" })).toEqual({ status: "ok" });
  });

  it("rejects unknown states and extra fields", () => {
    expect(healthSchema.safeParse({ status: "unknown" }).success).toBe(false);
    expect(healthSchema.safeParse({ status: "ok", extra: true }).success).toBe(false);
  });
});
