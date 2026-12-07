import { expect, it } from "vitest";
import {
  createOccurrenceSchema,
  editOccurrenceSchema,
  occurrenceFiltersSchema,
  occurrenceNoteSchema,
} from "./occurrences.ts";

const content = {
  studentId: "01950d40-a400-7000-8000-000000000001",
  typeId: "01950d40-a400-7000-8000-000000000002",
  occurredAt: "2026-12-07T12:00:00Z",
  description: "Relato fictício.",
};
it("accepts client identity and timestamp but rejects forged ownership and state", () => {
  expect(
    createOccurrenceSchema.safeParse({
      ...content,
      id: content.studentId,
      client_created_at: content.occurredAt,
    }).success,
  ).toBe(true);
  for (const field of ["createdBy", "assignedTo", "status", "deletedAt"]) {
    expect(createOccurrenceSchema.safeParse({ ...content, [field]: "forged" }).success).toBe(false);
  }
  expect(editOccurrenceSchema.safeParse({ ...content, id: content.studentId }).success).toBe(false);
});
it("limits content, requires meaningful notes and validates filter ranges", () => {
  expect(
    createOccurrenceSchema.safeParse({ ...content, description: "x".repeat(5001) }).success,
  ).toBe(false);
  expect(occurrenceNoteSchema.safeParse({ text: "   " }).success).toBe(false);
  expect(occurrenceNoteSchema.parse({ text: " Anotação fictícia. " }).text).toBe(
    "Anotação fictícia.",
  );
  expect(occurrenceFiltersSchema.safeParse({ page: 0 }).success).toBe(false);
  expect(occurrenceFiltersSchema.safeParse({ from: "2026-12-08", to: "2026-12-07" }).success).toBe(
    false,
  );
  expect(occurrenceFiltersSchema.safeParse({ from: "2026-02-30" }).success).toBe(false);
});
