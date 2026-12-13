import { permissionMatrix, roleSchema } from "@coordenafacil/shared";
import { describe, expect, it } from "vitest";
import { can } from "./index.ts";

describe("permission policy", () => {
  for (const role of ["teacher", "coordination", "direction"] as const) {
    it(`restricts ${role} withdrawal to its own flagged record`, () => {
      const actor = { id: "actor", role },
        row = { createdBy: "actor", createdAt: new Date(), reviewFlag: "possible_duplicate" };
      expect(can(actor, "occurrence.withdraw", row)).toBe(true);
      expect(can(actor, "occurrence.withdraw", { ...row, createdBy: "other" })).toBe(false);
      expect(can(actor, "occurrence.withdraw", { ...row, reviewFlag: "none" })).toBe(false);
    });
  }
  for (const [action, allowed] of Object.entries(permissionMatrix)) {
    for (const role of roleSchema.options) {
      it(`${role}: ${action}`, () => {
        const user = { id: "actor", role };
        const resource = {
          createdBy: "actor",
          createdAt: new Date(),
          reviewFlag: "possible_duplicate",
        };
        expect(can(user, action as keyof typeof permissionMatrix, resource)).toBe(
          (allowed as readonly string[]).includes(role),
        );
      });
    }
  }
  it("restricts teachers to their own records and the editing window", () => {
    const user = { id: "teacher", role: "teacher" } as const;
    const now = new Date("2026-08-10T12:00:00Z");
    const resource = {
      createdBy: user.id,
      createdAt: new Date(now.getTime() - 24 * 60 * 60 * 1000),
    };
    expect(can(user, "occurrence.edit", resource, now)).toBe(true);
    expect(
      can(
        user,
        "occurrence.edit",
        { ...resource, createdAt: new Date(resource.createdAt.getTime() - 1) },
        now,
      ),
    ).toBe(false);
    expect(can(user, "occurrence.view", { ...resource, createdBy: "other" }, now)).toBe(false);
    expect(can(user, "occurrence.view", undefined, now)).toBe(false);
    expect(can(user, "occurrence.withdraw", resource, now)).toBe(false);
    expect(
      can(user, "occurrence.withdraw", { ...resource, reviewFlag: "possible_duplicate" }, now),
    ).toBe(true);
    expect(can(null, "student.list")).toBe(false);
    expect(can(null, "document.verify")).toBe(true);
  });
});
