import {
  type ImportInput,
  type ImportPreview,
  importInputSchema,
  importLimits,
  importPreviewSchema,
  importResultSchema,
  type SchoolClassInput,
} from "@coordenafacil/shared";
import { type FormEvent, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { SelectField } from "../components/occurrence-fields.tsx";
import { todayAtSchool } from "../components/student-form.tsx";
import { Alert, Button, Stepper, TextField } from "../components/ui.tsx";
import { codeOf, http } from "../lib/http.ts";
import { errorMessage, ptBR } from "../strings/pt-BR.ts";
import { SchoolNav } from "./students.tsx";

const t = ptBR.students;
export function ImportStudentsPage() {
  const [step, setStep] = useState(1),
    [file, setFile] = useState<File>(),
    [year, setYear] = useState(Number(todayAtSchool().slice(0, 4))),
    [shift, setShift] = useState<SchoolClassInput["shift"]>("morning"),
    [date, setDate] = useState(todayAtSchool),
    [preview, setPreview] = useState<ImportPreview>(),
    [result, setResult] = useState(0),
    [pending, setPending] = useState(false),
    [error, setError] = useState("");
  const input = useRef<ImportInput | undefined>(undefined);
  async function review(event?: FormEvent) {
    event?.preventDefault();
    setError("");
    if (!file) {
      setError(t.fileRequired);
      return;
    }
    if (file.size > importLimits.bytes) {
      setError(ptBR.errors.CSV_TOO_LARGE);
      return;
    }
    if (!file.name.toLowerCase().endsWith(".csv")) {
      setError(ptBR.errors.CSV_FORMAT);
      return;
    }
    setPending(true);
    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      let binary = "";
      for (let i = 0; i < bytes.length; i += 16384)
        binary += String.fromCharCode(...bytes.subarray(i, i + 16384));
      const payload = importInputSchema.parse({
        contentBase64: btoa(binary),
        year,
        shift,
        startDate: date,
      });
      const data = await http("/api/students/import/preview", importPreviewSchema, payload);
      input.current = payload;
      setPreview(data);
      setStep(2);
    } catch (reason) {
      setError(errorMessage(codeOf(reason)));
    } finally {
      setPending(false);
    }
  }
  async function confirm() {
    if (!input.current || !preview?.reviewToken || pending) return;
    setPending(true);
    setError("");
    try {
      const response = await http("/api/students/import/confirm", importResultSchema, {
        ...input.current,
        reviewToken: preview.reviewToken,
      });
      setResult(response.processed);
      input.current = undefined;
      setPreview(undefined);
      setFile(undefined);
      setStep(3);
    } catch (reason) {
      setError(errorMessage(codeOf(reason)));
    } finally {
      setPending(false);
    }
  }
  return (
    <section className="task-page" aria-busy={pending}>
      <Stepper current={step} total={3} />
      <h1>{step === 1 ? t.uploadTitle : step === 2 ? t.reviewTitle : t.resultTitle}</h1>
      <SchoolNav />
      {error && <Alert tone="error">{error}</Alert>}
      {step === 1 && (
        <form onSubmit={review}>
          <p>{t.csvHelp}</p>
          <a className="text-link" href="/modelo-alunos.csv" download>
            {t.csvModel}
          </a>
          <TextField
            label={t.file}
            type="file"
            accept=".csv,text/csv"
            required
            onChange={(e) => setFile(e.target.files?.[0])}
          />
          <p>{t.csvClassHelp}</p>
          <TextField
            label={t.year}
            type="number"
            min={2000}
            max={2200}
            required
            value={year}
            onChange={(e) => setYear(Number(e.target.value))}
          />
          <SelectField
            label={t.shift}
            value={shift}
            onChange={(value) => setShift(value as SchoolClassInput["shift"])}
          >
            {Object.entries(t.shifts).map(([key, text]) => (
              <option key={key} value={key}>
                {text}
              </option>
            ))}
          </SelectField>
          <TextField
            label={t.startDate}
            type="date"
            required
            value={date}
            onChange={(e) => setDate(e.target.value)}
          />
          <Button type="submit" disabled={pending}>
            {pending ? ptBR.saving : t.review}
          </Button>
        </form>
      )}
      {step === 2 && preview && (
        <>
          <p>{t.previewHelp}</p>
          <p>{t.detectedEncoding(preview.encoding)}</p>
          <p>{t.previewCount(preview.rows.length)}</p>
          {!!preview.issues.length && (
            <Alert tone="error">{t.issueCount(preview.issues.length)}</Alert>
          )}
          <ul className="school-list">
            {preview.issues.map((issue) => (
              <li className="task-card" key={`${issue.line}-${issue.code}-${issue.field ?? ""}`}>
                <strong>{t.row(issue.line)}</strong>
                <p>{t.issues[issue.code as keyof typeof t.issues] ?? ptBR.errors.INVALID_INPUT}</p>
              </li>
            ))}
          </ul>
          <div className="actions">
            <Button
              disabled={pending || !preview.reviewToken || !!preview.issues.length}
              onClick={confirm}
            >
              {pending ? ptBR.saving : t.confirm}
            </Button>
            <Button
              variant="secondary"
              disabled={pending}
              onClick={() => {
                setStep(1);
                setPreview(undefined);
                input.current = undefined;
                setError("");
              }}
            >
              {t.chooseAgain}
            </Button>
            {error === ptBR.errors.IMPORT_REVIEW_REQUIRED && (
              <Button variant="secondary" disabled={pending} onClick={() => review()}>
                {t.review}
              </Button>
            )}
          </div>
          <ul className="school-list">
            {preview.rows.map((row) => (
              <li className="task-card" key={row.line}>
                <strong>
                  {t.row(row.line)}
                  {" · "}
                  {t.actions[row.action]}
                </strong>
                <p>{row.fullName}</p>
                <p>
                  {t.registration}
                  {": "}
                  {row.registrationNumber}
                  {" · "}
                  {ptBR.occurrences.class}
                  {": "}
                  {row.className}
                </p>
              </li>
            ))}
          </ul>
        </>
      )}
      {step === 3 && (
        <>
          <Alert tone="success">{t.imported(result)}</Alert>
          <Link className="button primary" to="/alunos">
            {t.back}
          </Link>
          <Button
            variant="secondary"
            onClick={() => {
              setStep(1);
              setError("");
            }}
          >
            {t.import}
          </Button>
        </>
      )}
    </section>
  );
}
