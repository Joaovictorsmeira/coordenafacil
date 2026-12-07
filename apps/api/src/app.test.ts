import { healthSchema } from "@coordenafacil/shared";
import { afterAll, describe, expect, it } from "vitest";
import { buildApp } from "./app.ts";

describe("public API", () => {
  const app = buildApp("development");
  afterAll(() => app.close());

  it("reports health without credentials", async () => {
    const response = await app.inject({ method: "GET", url: "/health" });
    expect(response.statusCode).toBe(200);
    expect(healthSchema.parse(response.json())).toEqual({ status: "ok" });
  });

  it("returns a stable error for an unknown API route", async () => {
    const response = await app.inject("/api/missing");
    expect(response.statusCode).toBe(401);
    expect(response.json()).toEqual({ code: "UNAUTHENTICATED", message: "UNAUTHENTICATED" });
  });
});
