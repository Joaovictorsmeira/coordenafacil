import { importLimits } from "@coordenafacil/shared";
import { fakerPT_BR as faker } from "@faker-js/faker";
import { expect, it } from "vitest";
import { parseStudentCsv } from "./csv.ts";

const input = (content: Buffer | string) => ({
  contentBase64: Buffer.from(content).toString("base64"),
  year: 2026,
  shift: "morning" as const,
  startDate: "2026-12-08",
});
it("decodes Windows-1252 Excel files and preserves registration leading zeros", () => {
  const data = Buffer.from(
    "nome;matricula;turma;responsavel;telefone\r\nJo\xe3o Fict\xedcio;0012;7 A;Pessoa Fict\xedcia;0000",
    "latin1",
  );
  const parsed = parseStudentCsv(input(data));
  expect(parsed.encoding).toBe("Windows-1252");
  expect(parsed.issues).toEqual([]);
  expect(parsed.rows[0]).toMatchObject({
    fullName: "João Fictício",
    registrationNumber: "0012",
    guardianName: "Pessoa Fictícia",
    line: 2,
  });
});
it("handles UTF-8 BOM, comma separators and quoted delimiters", () => {
  const parsed = parseStudentCsv(input('\ufeffnome,matricula,turma\n"Pessoa, Fictícia",001,"7 A"'));
  expect(parsed.encoding).toBe("UTF-8");
  expect(parsed.rows[0]?.fullName).toBe("Pessoa, Fictícia");
  expect(parsed.issues).toEqual([]);
});
it("reports line numbers for missing values, duplicate registrations and invalid fields", () => {
  const name = faker.person.fullName();
  const parsed = parseStudentCsv(
    input(
      `nome;matricula;turma\n${name};1;7 A\n${name};1;7 A\n${name};;7 A\n${"x".repeat(201)};3;7 A`,
    ),
  );
  expect(parsed.issues).toEqual(
    expect.arrayContaining([
      { line: 3, code: "CSV_DUPLICATE" },
      { line: 4, code: "CSV_REQUIRED" },
      { line: 5, code: "CSV_FIELD", field: "fullName" },
    ]),
  );
});
it.each([
  "nome;matricula\nNome;1",
  'nome;matricula;turma\n"aspas abertas;1;7 A',
  "nome;matricula;turma;turma\nNome;1;7 A;7 B",
])("rejects malformed headers and quoting without leaking contents", (text) => {
  expect(() => parseStudentCsv(input(text))).toThrow("CSV_FORMAT");
});
it("rejects empty, oversized and excessive-row files", () => {
  expect(() => parseStudentCsv(input("nome;matricula;turma"))).toThrow("CSV_EMPTY");
  expect(() => parseStudentCsv(input(Buffer.alloc(importLimits.bytes + 1)))).toThrow(
    "CSV_TOO_LARGE",
  );
  const rows = Array.from({ length: importLimits.rows + 1 }, (_, i) => `Pessoa Fictícia;${i};7 A`);
  expect(() => parseStudentCsv(input(`nome;matricula;turma\n${rows.join("\n")}`))).toThrow(
    "CSV_TOO_MANY_ROWS",
  );
});
