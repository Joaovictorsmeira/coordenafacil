import {
  type ImportInput,
  type ImportPreview,
  importLimits,
  studentInputSchema,
} from "@coordenafacil/shared";
import { parse } from "csv-parse/sync";
import { z } from "zod";
import { ApiError } from "../../errors.ts";

export type ImportRow = {
  line: number;
  fullName: string;
  registrationNumber: string;
  className: string;
  guardianName?: string;
  guardianPhone?: string;
};
export function parseStudentCsv(input: ImportInput) {
  const bytes = Buffer.from(input.contentBase64, "base64");
  if (bytes.length > importLimits.bytes) throw new ApiError(413, "CSV_TOO_LARGE");
  let text: string;
  let encoding: ImportPreview["encoding"] = "UTF-8";
  try {
    text = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    text = new TextDecoder("windows-1252").decode(bytes);
    encoding = "Windows-1252";
  }
  if (text.includes("\0")) throw new ApiError(400, "CSV_FORMAT");
  let records: { record: string[]; info: { lines: number } }[] = [];
  const required = ["nome", "matricula", "turma"];
  for (const delimiter of [";", ","]) {
    try {
      const parsed: unknown = parse(text, {
        delimiter,
        bom: true,
        trim: true,
        skip_empty_lines: true,
        relax_column_count: true,
        max_record_size: 4096,
        to: importLimits.rows + 2,
        info: true,
      });
      const result = z
        .array(z.object({ record: z.array(z.string()), info: z.object({ lines: z.number() }) }))
        .parse(parsed);
      const header = result[0]?.record.map((s) => s.trim().toLowerCase()) ?? [];
      if (required.every((key) => header.includes(key))) {
        records = result;
        break;
      }
    } catch {
      /* Try the other separator without logging file contents. */
    }
  }
  if (!records.length) throw new ApiError(400, "CSV_FORMAT");
  if (records.length > importLimits.rows + 1) throw new ApiError(413, "CSV_TOO_MANY_ROWS");
  const header = records.shift()?.record.map((s) => s.trim().toLowerCase()) ?? [];
  if (
    new Set(header).size !== header.length ||
    header.some((h) => ![...required, "responsavel", "telefone"].includes(h))
  )
    throw new ApiError(400, "CSV_FORMAT");
  const rows: ImportRow[] = [],
    issues: ImportPreview["issues"] = [],
    seen = new Set<string>();
  if (!records.length) throw new ApiError(400, "CSV_EMPTY");
  for (const item of records) {
    const line = item.info.lines;
    if (item.record.length !== header.length) {
      issues.push({ line, code: "CSV_COLUMNS" });
      continue;
    }
    const get = (key: string) => item.record[header.indexOf(key)]?.trim() ?? "";
    const record = {
      fullName: get("nome"),
      registrationNumber: get("matricula"),
      className: get("turma"),
      ...(header.includes("responsavel") ? { guardianName: get("responsavel") } : {}),
      ...(header.includes("telefone") ? { guardianPhone: get("telefone") } : {}),
      line,
    };
    // Validate only the student fields: row metadata and class name have separate contracts.
    const student = studentInputSchema.safeParse({
      fullName: record.fullName,
      registrationNumber: record.registrationNumber,
      guardianName: record.guardianName,
      guardianPhone: record.guardianPhone,
    });
    if (!student.success) {
      for (const issue of student.error.issues)
        issues.push({ line, code: "CSV_FIELD", field: issue.path.join(".") });
      continue;
    }
    if (!record.registrationNumber || !record.className || record.className.length > 80) {
      issues.push({ line, code: "CSV_REQUIRED" });
      continue;
    }
    if (seen.has(record.registrationNumber)) {
      issues.push({ line, code: "CSV_DUPLICATE" });
      continue;
    }
    seen.add(record.registrationNumber);
    rows.push(record);
  }
  return { rows, issues, encoding };
}
