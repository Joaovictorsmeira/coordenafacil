import {
  certificateCreateSchema,
  certificateOptionsSchema,
  certificateRecordSchema,
  type StudentSummary,
  syncItemSchema,
} from "@coordenafacil/shared";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { LoadState } from "../components/occurrence-fields.tsx";
import { StudentSearch } from "../components/student-search.tsx";
import { Alert, Button, Stepper, TextArea, TextField } from "../components/ui.tsx";
import {
  type CertificatePhoto,
  certificateEndDate,
  prepareCertificatePhoto,
} from "../lib/certificate-photo.ts";
import { codeOf, http } from "../lib/http.ts";
import { occurrenceId } from "../lib/occurrence-id.ts";
import { useRemote } from "../lib/remote.ts";
import { formatDay } from "../lib/school-time.ts";
import { useSession } from "../lib/session.tsx";
import { offline } from "../offline/runtime.ts";
import { useOffline } from "../offline/use-offline.ts";
import { errorMessage, ptBR } from "../strings/pt-BR.ts";

const t = ptBR.certificates;
export function RegisterCertificatePage() {
  const outbox = useOffline();
  const { session } = useSession();
  const [queued, setQueued] = useState(false);
  const remote = useRemote("/api/certificates/options", certificateOptionsSchema),
    navigate = useNavigate();
  const [id] = useState(occurrenceId),
    [step, setStep] = useState(1),
    [student, setStudent] = useState<StudentSummary>(),
    [start, setStart] = useState(""),
    [end, setEnd] = useState(""),
    [customPeriod, setCustomPeriod] = useState(false),
    [notes, setNotes] = useState(""),
    [file, setFile] = useState<CertificatePhoto>(),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null),
    dateFields = useRef<HTMLDivElement>(null),
    photoJob = useRef(0),
    initialized = useRef(false),
    previewUrl = useRef<string | null>(null);
  useEffect(() => {
    if (queued && outbox.syncedIds.includes(id))
      navigate(`/atestados/${id}`, { replace: true, state: { certificateSaved: true } });
  }, [queued, outbox.syncedIds, id, navigate]);
  const enabled = remote.data?.attachmentEnabled ?? false,
    total = enabled ? 4 : 3,
    headingReady = !!remote.data;
  useLayoutEffect(() => {
    if (headingReady && step) heading.current?.focus();
  }, [step, headingReady]);
  useEffect(() => {
    if (remote.data && !initialized.current) {
      initialized.current = true;
      setStart(remote.data.today);
      setEnd(remote.data.today);
    }
  }, [remote.data]);
  useEffect(() => {
    if (remote.data && !remote.data.attachmentEnabled) {
      photoJob.current++;
      setBusy(false);
      setFile(undefined);
      setStep((value) => Math.min(value, 3));
    }
  }, [remote.data]);
  useEffect(() => {
    if (previewUrl.current) URL.revokeObjectURL(previewUrl.current);
    previewUrl.current = file?.preview ?? null;
  }, [file]);
  useEffect(
    () => () => {
      photoJob.current++;
      if (previewUrl.current) URL.revokeObjectURL(previewUrl.current);
    },
    [],
  );
  async function photo(blob?: Blob, rotate = false) {
    if (!blob) return;
    const job = ++photoJob.current;
    setBusy(true);
    setError("");
    try {
      const value = await prepareCertificatePhoto(blob, rotate);
      if (job === photoJob.current) setFile(value);
      else if (value.preview) URL.revokeObjectURL(value.preview);
    } catch (reason) {
      if (job === photoJob.current) setError(errorMessage(codeOf(reason)));
    } finally {
      if (job === photoJob.current) setBusy(false);
    }
  }
  function next() {
    setError("");
    if (
      step === 2 &&
      !certificateCreateSchema.safeParse({
        id,
        studentId: student?.id,
        startDate: start,
        endDate: end,
        notes,
      }).success
    ) {
      setError(t.invalidPeriod);
      return;
    }
    setStep(step + 1);
  }
  async function save() {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const input = certificateCreateSchema.parse({
        id,
        studentId: student?.id,
        startDate: start,
        endDate: end,
        notes,
        ...(file && enabled ? { attachment: { contentBase64: file.contentBase64 } } : {}),
      });
      const connection = offline.snapshot();
      if (session && connection.enabled && connection.ready && !connection.online) {
        await offline.enqueue(
          syncItemSchema.parse({ kind: "certificate", userId: session.user.id, data: input }),
        );
        setQueued(true);
        return;
      }
      const record = await http("/api/certificates", certificateRecordSchema, input);
      navigate(`/atestados/${record.id}`, { replace: true, state: { certificateSaved: true } });
    } catch (reason) {
      const code = codeOf(reason);
      if (code === "NETWORK" && session && offline.snapshot().enabled) {
        try {
          await offline.enqueue(
            syncItemSchema.parse({
              kind: "certificate",
              userId: session.user.id,
              data: {
                id,
                studentId: student?.id,
                startDate: start,
                endDate: end,
                notes,
                ...(file && enabled ? { attachment: { contentBase64: file.contentBase64 } } : {}),
              },
            }),
          );
          setQueued(true);
        } catch (error) {
          setError(errorMessage(codeOf(error)));
        }
      } else setError(errorMessage(code));
      if (code === "FEATURE_DISABLED") remote.refresh();
    } finally {
      setBusy(false);
    }
  }
  if (queued)
    return (
      <section className="task-page">
        <h1 ref={heading} tabIndex={-1}>
          {ptBR.offline.saved}
        </h1>
        <Alert tone="success">{ptBR.offline.savedHelp}</Alert>
        <Link className="button" to="/">
          {ptBR.returnHome}
        </Link>
      </section>
    );
  if (!remote.data) return <LoadState error={remote.error} retry={remote.refresh} />;
  return (
    <section className="form-page certificate-wizard">
      <h1 ref={heading} tabIndex={-1}>
        {step === 1 ? t.who : step === 2 ? t.dates : step === total ? t.review : t.photo}
      </h1>
      <Stepper current={step} total={total} />
      {error && <Alert tone="error">{error}</Alert>}
      {step === 1 && (
        <>
          {student ? (
            <div className="task-card">
              <p>
                {student.fullName} · {student.className}
              </p>
              <Button variant="secondary" onClick={() => setStudent(undefined)}>
                {t.changeStudent}
              </Button>
            </div>
          ) : (
            <StudentSearch selectedId={undefined} onSelect={setStudent} />
          )}
          <Button disabled={!student} onClick={next}>
            {t.choose}
          </Button>
        </>
      )}
      {step === 2 && (
        <>
          <div className="actions">
            <Button
              variant="secondary"
              aria-pressed={!customPeriod && start === remote.data?.today && end === start}
              onClick={() => {
                setCustomPeriod(false);
                setStart(remote.data?.today ?? "");
                setEnd(remote.data?.today ?? "");
              }}
            >
              {t.today}
            </Button>
            {[1, 2, 3].map((days) => (
              <Button
                key={days}
                variant="secondary"
                aria-pressed={!customPeriod && end === certificateEndDate(start, days)}
                onClick={() => {
                  setCustomPeriod(false);
                  setEnd(certificateEndDate(start, days));
                }}
              >
                {days === 1 ? t.oneDay : days === 2 ? t.twoDays : t.threeDays}
              </Button>
            ))}
            <Button
              variant="secondary"
              aria-pressed={customPeriod}
              aria-controls="certificate-dates"
              onClick={() => {
                setCustomPeriod(true);
                dateFields.current?.querySelector("input")?.focus();
              }}
            >
              {t.otherPeriod}
            </Button>
          </div>
          <p className="field-hint">{t.dayShortcutsHelp}</p>
          <div id="certificate-dates" ref={dateFields}>
            <TextField
              label={t.start}
              {...(customPeriod ? { hint: t.customPeriodHelp } : {})}
              type="date"
              value={start}
              required
              onChange={(e) => {
                setCustomPeriod(true);
                setStart(e.target.value);
                if (end < e.target.value) setEnd(e.target.value);
              }}
            />
            <TextField
              label={t.end}
              type="date"
              min={start}
              value={end}
              required
              onChange={(e) => {
                setCustomPeriod(true);
                setEnd(e.target.value);
              }}
            />
          </div>
          <TextArea
            label={t.notes}
            maxLength={200}
            rows={3}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
          />
          <p className="field-hint">{t.notesHelp}</p>
          {!enabled && <p className="field-hint">{t.attachmentsDisabled}</p>}
          <Button onClick={next}>{t.choose}</Button>
        </>
      )}
      {enabled && step === 3 && (
        <>
          <Alert>{t.warning}</Alert>
          <TextField
            label={t.file}
            hint={t.fileHint}
            type="file"
            accept="image/jpeg,image/png,image/webp,application/pdf"
            capture="environment"
            disabled={busy}
            onChange={(e) => void photo(e.target.files?.[0])}
          />
          {file?.preview && (
            <img className="certificate-photo" src={file.preview} alt={t.preview} />
          )}
          {file && !file.preview && <p>{t.pdfSelected}</p>}
          <div className="actions">
            {file?.image && (
              <Button
                variant="secondary"
                disabled={busy}
                onClick={() => void photo(file.image ?? undefined, true)}
              >
                {t.rotate}
              </Button>
            )}
            {file && (
              <Button variant="secondary" disabled={busy} onClick={() => setFile(undefined)}>
                {t.removeFile}
              </Button>
            )}
            <Button disabled={busy} onClick={next}>
              {file ? t.choose : t.skipPhoto}
            </Button>
          </div>
        </>
      )}
      {step === total && (
        <>
          <dl className="task-card">
            <dt>{t.student}</dt>
            <dd>
              {student?.fullName} · {student?.className}
            </dd>
            <dt>{t.period}</dt>
            <dd>{t.periodLabel(formatDay(start), formatDay(end))}</dd>
            {notes && (
              <>
                <dt>{t.notes}</dt>
                <dd>{notes}</dd>
              </>
            )}
            <dt>{t.photo}</dt>
            <dd>{file ? t.hasFile : t.noFile}</dd>
          </dl>
          {file && (
            <Button variant="secondary" disabled={busy} onClick={() => setFile(undefined)}>
              {t.removeFile}
            </Button>
          )}
          <Button disabled={busy} onClick={() => void save()}>
            {busy ? ptBR.saving : t.save}
          </Button>
        </>
      )}
      {step > 1 && (
        <Button
          variant="secondary"
          disabled={busy}
          onClick={() => {
            setError("");
            setStep(step - 1);
          }}
        >
          {t.back}
        </Button>
      )}
      <Link className="text-link" to="/atestados">
        {t.list}
      </Link>
    </section>
  );
}
