import { expect, it } from "vitest";
import { certificateEndDate } from "./certificate-photo.ts";

it.each([
  ["2026-12-08", 1, "2026-12-08"],
  ["2026-12-31", 2, "2027-01-01"],
  ["2028-02-28", 3, "2028-03-01"],
])("counts %s for %s days inclusively across calendar boundaries", (start, days, expected) => {
  expect(certificateEndDate(String(start), Number(days))).toBe(expected);
});
