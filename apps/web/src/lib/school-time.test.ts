import { expect, it } from "vitest";
import { dateInput, formatDay, inputToIso, returnDay, schoolDay } from "./school-time.ts";

it("uses the school day across UTC midnight and month boundaries", () => {
  const now = new Date("2026-03-01T01:30:00Z");
  expect(schoolDay(now, "America/Sao_Paulo")).toBe("2026-02-28");
  expect(dateInput(now, "America/Sao_Paulo")).toBe("2026-02-28T22:30");
  expect(returnDay(now, 1, "America/Sao_Paulo")).toBe("2026-03-01");
  expect(returnDay(now, 3, "America/Sao_Paulo")).toBe("2026-03-03");
  expect(returnDay(now, 7, "America/Sao_Paulo")).toBe("2026-03-07");
  expect(formatDay("2026-03-01")).toBe("01/03/2026");
});
it("converts local input and rejects invalid and nonexistent local times", () => {
  expect(inputToIso("2026-12-07T09:30", "America/Sao_Paulo")).toBe("2026-12-07T12:30:00.000Z");
  expect(inputToIso("2026-03-08T02:30", "America/New_York")).toBeNull();
  expect(inputToIso("2026-03-08T03:30", "America/New_York")).toBe("2026-03-08T07:30:00.000Z");
  expect(inputToIso("2026-02-30T09:00", "UTC")).toBeNull();
  expect(inputToIso("", "UTC")).toBeNull();
});
