import {
  type DocumentInput,
  type DocumentKind,
  documentInputSchema,
  documentKinds,
  documentListSchema,
  documentPreviewSchema,
  documentSummarySchema,
  documentVerificationSchema,
  occurrenceDetailSchema,
  occurrenceListSchema,
  type StudentSummary,
} from "@coordenafacil/shared";
import { useLayoutEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { z } from "zod";
import { LoadState, SelectField } from "../components/occurrence-fields.tsx";
import { StudentSearch } from "../components/student-search.tsx";
import {
  Alert,
  Button,
  ChoiceButtons,
  ConfirmDialog,
  Stepper,
  TextArea,
  TextField,
} from "../components/ui.tsx";
import { codeOf, downloadDocument, http } from "../lib/http.ts";
import { occurrenceId as newId } from "../lib/occurrence-id.ts";
import { useRemote } from "../lib/remote.ts";
import { useSession } from "../lib/session.tsx";
import { errorMessage, ptBR } from "../strings/pt-BR.ts";

const t = ptBR.documents;
const moment = (value: string) =>
  new Intl.DateTimeFormat("pt-BR", {
    timeZone: "America/Sao_Paulo",
    dateStyle: "short",
    timeStyle: "short",
  }).format(new Date(value));
export function DocumentsPage() {
  const [page, setPage] = useState(1),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [revoke, setRevoke] = useState<string>();
  const remote = useRemote(`/api/documents?page=${page}`, documentListSchema),
    { session } = useSession();
  const manager = session?.user.role === "coordination" || session?.user.role === "direction";
  async function download(id: string) {
    setBusy(true);
    setError("");
    try {
      await downloadDocument(id);
    } catch (reason) {
      setError(errorMessage(codeOf(reason)));
    } finally {
      setBusy(false);
    }
  }
  async function confirm() {
    if (!revoke || busy) return;
    setBusy(true);
    setError("");
    try {
      await http(`/api/documents/${revoke}/revoke`, z.undefined(), {});
      setRevoke(undefined);
      remote.refresh();
    } catch (reason) {
      setError(errorMessage(codeOf(reason)));
    } finally {
      setBusy(false);
    }
  }
  return (
    <section>
      <h1>{t.title}</h1>
      <div className="actions">
        <Link className="button primary" to="/documentos/novo">
          {t.new}
        </Link>
        {session?.user.role === "direction" && (
          <Link className="button secondary" to="/documentos/escola">
            {t.settings}
          </Link>
        )}
      </div>
      <p>{t.privacy}</p>
      {error && <Alert tone="error">{error}</Alert>}
      <h2>{t.list}</h2>
      {remote.pending || !remote.data ? (
        <LoadState error={remote.error} retry={remote.refresh} />
      ) : (
        <>
          {!remote.data.items.length && <p>{t.empty}</p>}
          <ul className="document-list">
            {remote.data.items.map((item) => (
              <li className="task-card" key={item.id}>
                <h3>{t.kinds[item.kind]}</h3>
                <p>{t.issuedLabel(item.studentName, moment(item.issuedAt))}</p>
                <p>{item.revokedAt ? t.revoked : t.valid}</p>
                <div className="actions">
                  {!item.revokedAt && (
                    <Button
                      variant="secondary"
                      disabled={busy}
                      onClick={() => void download(item.id)}
                    >
                      {t.reprint}
                    </Button>
                  )}
                  {manager && !item.revokedAt && (
                    <Button variant="quiet" disabled={busy} onClick={() => setRevoke(item.id)}>
                      {t.revoke}
                    </Button>
                  )}
                </div>
              </li>
            ))}
          </ul>
          <nav className="actions" aria-label={ptBR.students.pagination}>
            <Button
              variant="secondary"
              disabled={remote.data.page <= 1}
              onClick={() => setPage((remote.data?.page ?? 1) - 1)}
            >
              {ptBR.occurrences.previous}
            </Button>
            <span>{t.pages(remote.data.page, remote.data.pages)}</span>
            <Button
              variant="secondary"
              disabled={remote.data.page >= remote.data.pages}
              onClick={() => setPage((remote.data?.page ?? 1) + 1)}
            >
              {ptBR.occurrences.more}
            </Button>
          </nav>
        </>
      )}
      <ConfirmDialog
        open={!!revoke}
        title={t.revokeTitle}
        confirmLabel={t.revoke}
        onCancel={() => {
          if (!busy) setRevoke(undefined);
        }}
        onConfirm={() => void confirm()}
      >
        <p>{t.revokeHelp}</p>
      </ConfirmDialog>
    </section>
  );
}
function OccurrencePicker({ value, onChange }: { value: string; onChange: (id: string) => void }) {
  const [page, setPage] = useState(1),
    remote = useRemote(`/api/occurrences?page=${page}`, occurrenceListSchema);
  if (!remote.data) return <LoadState error={remote.error} retry={remote.refresh} />;
  return (
    <>
      <SelectField label={t.occurrence} value={value} onChange={onChange}>
        <option value="">{t.chooseOccurrence}</option>
        {remote.data.items.map((item) => (
          <option key={item.id} value={item.id}>
            {t.issuedLabel(item.studentName, moment(item.occurredAt))}
          </option>
        ))}
      </SelectField>
      <div className="actions">
        <Button
          variant="secondary"
          disabled={page === 1}
          onClick={() => {
            onChange("");
            setPage(page - 1);
          }}
        >
          {ptBR.occurrences.previous}
        </Button>
        <Button
          variant="secondary"
          disabled={!remote.data.hasMore}
          onClick={() => {
            onChange("");
            setPage(page + 1);
          }}
        >
          {ptBR.occurrences.more}
        </Button>
      </div>
    </>
  );
}
function SelectedOccurrence({ id }: { id: string }) {
  const remote = useRemote(`/api/occurrences/${id}`, occurrenceDetailSchema);
  return remote.data ? (
    <p>
      {t.issuedLabel(remote.data.occurrence.studentName, moment(remote.data.occurrence.occurredAt))}
    </p>
  ) : (
    <LoadState error={remote.error} retry={remote.refresh} />
  );
}
export function IssueDocumentPage() {
  const params = useParams(),
    { session } = useSession();
  const [id] = useState(newId),
    [step, setStep] = useState(params.occurrenceId ? 2 : 1),
    [kind, setKind] = useState<DocumentKind>(
      params.occurrenceId ? "occurrence_report" : "enrollment_declaration",
    ),
    [student, setStudent] = useState<StudentSummary>(),
    [occurrence, setOccurrence] = useState(params.occurrenceId ?? ""),
    [guardian, setGuardian] = useState(""),
    [date, setDate] = useState(""),
    [start, setStart] = useState(""),
    [end, setEnd] = useState(""),
    [additional, setAdditional] = useState(""),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [review, setReview] = useState<{
      input: DocumentInput;
      preview: z.infer<typeof documentPreviewSchema>;
    }>(),
    [issued, setIssued] = useState<string>();
  const heading = useRef<HTMLHeadingElement>(null);
  const focusKey = issued ?? String(step);
  useLayoutEffect(() => {
    if (focusKey) heading.current?.focus();
  }, [focusKey]);
  async function preview() {
    if (busy) return;
    const parsed = documentInputSchema.safeParse(
      kind === "occurrence_report"
        ? { id, kind, occurrenceId: occurrence, additionalText: additional }
        : kind === "enrollment_declaration"
          ? { id, kind, studentId: student?.id }
          : {
              id,
              kind,
              studentId: student?.id,
              guardianName: guardian,
              attendanceDate: date,
              startTime: start,
              endTime: end,
            },
    );
    if (!parsed.success) {
      setError(errorMessage("INVALID_INPUT"));
      return;
    }
    setBusy(true);
    setError("");
    try {
      setReview({
        input: parsed.data,
        preview: await http("/api/documents/preview", documentPreviewSchema, parsed.data),
      });
      setStep(3);
    } catch (reason) {
      setError(errorMessage(codeOf(reason)));
    } finally {
      setBusy(false);
    }
  }
  async function issue() {
    if (!review || busy) return;
    setBusy(true);
    setError("");
    try {
      const item = await http("/api/documents/issue", documentSummarySchema, {
        input: review.input,
        reviewToken: review.preview.reviewToken,
      });
      setIssued(item.id);
    } catch (reason) {
      setError(errorMessage(codeOf(reason)));
    } finally {
      setBusy(false);
    }
  }
  async function download() {
    if (!issued) return;
    setBusy(true);
    setError("");
    try {
      await downloadDocument(issued);
    } catch (reason) {
      setError(errorMessage(codeOf(reason)));
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="form-page document-wizard">
      <h1 ref={heading} tabIndex={-1}>
        {issued ? t.saved : step === 1 ? t.choose : step === 2 ? t.details : t.preview}
      </h1>
      {!issued && <Stepper current={step} total={3} />}
      {error && <Alert tone="error">{error}</Alert>}
      {issued ? (
        <>
          <Button disabled={busy} onClick={() => void download()}>
            {t.download}
          </Button>
          <Link className="button secondary" to="/documentos">
            {t.list}
          </Link>
        </>
      ) : (
        <>
          {step === 1 && (
            <>
              <ChoiceButtons
                legend={t.kind}
                options={documentKinds
                  .filter(
                    (key) => key !== "occurrence_report" || session?.user.role !== "secretary",
                  )
                  .map((key) => ({ value: key, label: t.kinds[key] }))}
                value={kind}
                onChange={(key) => setKind(key as DocumentKind)}
              />
              <Button onClick={() => setStep(2)}>{t.next}</Button>
            </>
          )}
          {step === 2 && (
            <>
              <h2>{t.kinds[kind]}</h2>
              {kind === "occurrence_report" ? (
                <>
                  <Alert>{t.provisional}</Alert>
                  {params.occurrenceId ? (
                    <SelectedOccurrence id={params.occurrenceId} />
                  ) : (
                    <OccurrencePicker value={occurrence} onChange={setOccurrence} />
                  )}
                  <TextArea
                    label={t.additionalText}
                    value={additional}
                    maxLength={3000}
                    onChange={(e) => setAdditional(e.target.value)}
                  />
                </>
              ) : (
                <>
                  {student ? (
                    <div className="task-card">
                      <p>
                        {student.fullName} · {student.className}
                      </p>
                      <Button variant="secondary" onClick={() => setStudent(undefined)}>
                        {t.change}
                      </Button>
                    </div>
                  ) : (
                    <StudentSearch selectedId={undefined} onSelect={setStudent} />
                  )}
                  {kind === "guardian_attendance_declaration" && (
                    <>
                      <TextField
                        label={t.guardianName}
                        value={guardian}
                        maxLength={200}
                        onChange={(e) => setGuardian(e.target.value)}
                      />
                      <TextField
                        label={t.attendanceDate}
                        type="date"
                        value={date}
                        onChange={(e) => setDate(e.target.value)}
                      />
                      <TextField
                        label={t.startTime}
                        type="time"
                        value={start}
                        onChange={(e) => setStart(e.target.value)}
                      />
                      <TextField
                        label={t.endTime}
                        type="time"
                        value={end}
                        onChange={(e) => setEnd(e.target.value)}
                      />
                    </>
                  )}
                </>
              )}
              <Button disabled={busy} onClick={() => void preview()}>
                {busy ? ptBR.saving : t.seePreview}
              </Button>
            </>
          )}
          {step === 3 && review && (
            <>
              <p>{t.printHelp}</p>
              <article className="task-card document-preview">
                <h2>{review.preview.snapshot.school.name}</h2>
                <p>{review.preview.snapshot.school.header}</p>
                <h3>{t.kinds[kind]}</h3>
                <p className="document-body">{review.preview.snapshot.body}</p>
                <p>
                  {review.preview.snapshot.school.city} · {review.preview.snapshot.dateText}
                </p>
                <p>{review.preview.snapshot.school.directionName}</p>
                {kind === "occurrence_report" && <p className="field-hint">{t.provisional}</p>}
                {review.preview.snapshot.demo && <p className="field-hint">{t.testCopy}</p>}
              </article>
              <Button disabled={busy} onClick={() => void issue()}>
                {busy ? ptBR.saving : t.generate}
              </Button>
            </>
          )}
          {step > 1 && (
            <Button
              variant="secondary"
              disabled={busy}
              onClick={() => {
                setError("");
                setReview(undefined);
                setStep(step - 1);
              }}
            >
              {t.back}
            </Button>
          )}
        </>
      )}
      <Link className="text-link" to="/documentos">
        {t.list}
      </Link>
    </section>
  );
}
export function VerifyDocumentPage() {
  const { code } = useParams(),
    remote = useRemote(`/api/verify/${encodeURIComponent(code ?? "")}`, documentVerificationSchema);
  return (
    <section>
      <h1>{t.verifyTitle}</h1>
      <p>{t.verifyHelp}</p>
      {remote.data ? (
        <div className="task-card">
          <h2>{remote.data.schoolName}</h2>
          <dl>
            <dt>{t.kind}</dt>
            <dd>{t.kinds[remote.data.kind]}</dd>
            <dt>{t.issueDate}</dt>
            <dd>{moment(remote.data.issuedAt)}</dd>
            <dt>{t.status}</dt>
            <dd>
              <strong>{remote.data.status === "valid" ? t.valid : t.revoked}</strong>
            </dd>
          </dl>
        </div>
      ) : remote.error === "NOT_FOUND" || remote.error === "INVALID_INPUT" ? (
        <Alert tone="error">{t.missing}</Alert>
      ) : (
        <LoadState error={remote.error} retry={remote.refresh} />
      )}
    </section>
  );
}
