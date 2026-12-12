import { expect, it } from "vitest";
import { certificateEndDate } from "./certificate-photo.ts";

it.each([
  ["2026-12-08", 0, "2026-12-08"],
  ["2026-12-08", 1, "2026-12-09"],
  ["2026-12-08", 2, "2026-12-10"],
  ["2026-12-08", 3, "2026-12-11"],
  ["2026-12-31", 1, "2027-01-01"],
  ["2026-12-31", 2, "2027-01-02"],
  ["2028-02-28", 1, "2028-02-29"],
  ["2028-02-28", 3, "2028-03-02"],
])("advances %s by %s calendar days", (start, days, expected) => {
  expect(certificateEndDate(String(start), Number(days))).toBe(expected);
});
