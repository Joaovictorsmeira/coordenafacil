import {
  createOccurrenceSchema,
  occurrenceOptionsSchema,
  occurrenceSummarySchema,
  permissionMatrix,
  type Role,
  type StudentSummary,
  studentLookupSchema,
  syncItemSchema,
} from "@coordenafacil/shared";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { z } from "zod";
import { DuplicateWarning } from "../components/duplicate-warning.tsx";
import { ManualStudent } from "../components/manual-student.tsx";
import { LoadState, SelectField } from "../components/occurrence-fields.tsx";
import { StudentSearch } from "../components/student-search.tsx";
import { Alert, Button, ChoiceButtons, Stepper, TextField } from "../components/ui.tsx";
import { OccurrenceAssistant } from "../features/occurrence-assistant/assistant.tsx";
import { codeOf, http } from "../lib/http.ts";
import { occurrenceId } from "../lib/occurrence-id.ts";
import { useRemote } from "../lib/remote.ts";
import { dateInput, formatMoment, inputToIso } from "../lib/school-time.ts";
import { useSession } from "../lib/session.tsx";
import { offline } from "../offline/runtime.ts";
import { useOffline } from "../offline/use-offline.ts";
import { errorMessage, ptBR } from "../strings/pt-BR.ts";

const t = ptBR.occurrences;
export function RegisterOccurrencePage() {
  const outbox = useOffline();
  const { session } = useSession();
  const canCreateStudent =
    !!session &&
    (permissionMatrix["student.manage"] as readonly Role[]).includes(session.user.role);
  const lookup = useRemote("/api/students/lookup", studentLookupSchema);
  const options = useRemote("/api/occurrences/options", occurrenceOptionsSchema);
  const [step, setStep] = useState(1),
    [student, setStudent] = useState<StudentSummary>(),
    [manual, setManual] = useState(false),
    [newStudent, setNewStudent] = useState(false),
    [byClass, setByClass] = useState(false),
    [focusSearch, setFocusSearch] = useState(false),
    [hasSearch, setHasSearch] = useState(false),
    [classId, setClassId] = useState(""),
    [typeId, setTypeId] = useState(""),
    [description, setDescription] = useState(""),
    [when, setWhen] = useState(""),
    [changeTime, setChangeTime] = useState(false),
    [sigeDone, setSigeDone] = useState(false),
    [sigeAt, setSigeAt] = useState(""),
    [error, setError] = useState(""),
    [pending, setPending] = useState(false),
    [savedId, setSavedId] = useState("");
  const [queued, setQueued] = useState(false);
  const startedAt = useRef(performance.now());
  const measurement = useRef<{ durationMs: number; offline: boolean } | undefined>(undefined);
  const measuringUser = session?.user.id;
  useEffect(() => {
    if (!savedId || !measuringUser) return;
    measurement.current ??= {
      durationMs: Math.min(
        86400000,
        Math.max(0, Math.round(performance.now() - startedAt.current)),
      ),
      offline: queued,
    };
    let sent = false,
      busy = false;
    const controller = new AbortController();
    async function send() {
      if (sent || busy || !navigator.onLine || !measurement.current) return;
      busy = true;
      try {
        await http(
          "/api/metrics",
          z.undefined(),
          { event: "occurrence.completed", ...measurement.current },
          controller.signal,
        );
        sent = true;
      } catch {
        /* Optional measurement never changes the saved record. */
      } finally {
        busy = false;
      }
    }
    void send();
    window.addEventListener("online", send);
    return () => {
      controller.abort();
      window.removeEventListener("online", send);
    };
  }, [savedId, queued, measuringUser]);
  const [assistantBusy, setAssistantBusy] = useState(false);
  const [duplicate, setDuplicate] = useState(false),
    [withdrawn, setWithdrawn] = useState(false);
  useEffect(() => {
    offline.activeReview(savedId);
    return () => offline.activeReview("");
  }, [savedId]);
  const heading = useRef<HTMLHeadingElement>(null);
  const selectedCard = useRef<HTMLDivElement>(null);
  const studentId = student?.id;
  useLayoutEffect(() => {
    if (studentId) selectedCard.current?.focus();
  }, [studentId]);
  const attempt = useRef<{ id: string; client_created_at: string; occurredAt: string } | null>(
    null,
  );
  const focusKey = savedId || String(step);
  useLayoutEffect(() => {
    if (focusKey) heading.current?.focus();
  }, [focusKey]);
  const zone = options.data?.timezone ?? "America/Sao_Paulo";
  const selectedType = options.data?.types.find((item) => item.id === typeId);
  function forward() {
    if (step === 1 && !student) {
      setError(t.missingStudent);
      return;
    }
    if (step === 2 && !typeId) {
      setError(t.missingType);
      return;
    }
    if (step === 2 && changeTime && !inputToIso(when, zone)) {
      setError(t.invalidDate);
      return;
    }
    if (step === 2 && sigeDone && !inputToIso(sigeAt, zone)) {
      setError(t.invalidDate);
      return;
    }
    if (step === 2)
      attempt.current = {
        id: occurrenceId(),
        client_created_at: new Date().toISOString(),
        occurredAt: changeTime ? (inputToIso(when, zone) ?? "") : new Date().toISOString(),
      };
    setError("");
    setStep(step + 1);
  }
  async function save() {
    if (!attempt.current || !student || !options.data) return;
    const input = createOccurrenceSchema.safeParse({
      ...attempt.current,
      studentId: student.id,
      typeId,
      description,
      ...(newStudent
        ? { newStudent: { fullName: student.fullName, classId: student.classId } }
        : {}),
      ...(options.data.sigeEnabled
        ? { sigeRegisteredAt: sigeDone ? inputToIso(sigeAt, zone) : null }
        : {}),
    });
    if (!input.success) {
      setError(ptBR.errors.INVALID_INPUT);
      return;
    }
    setPending(true);
    setError("");
    async function defer() {
      if (!session) return;
      const row = await offline.enqueue(
        syncItemSchema.parse({ kind: "occurrence", userId: session.user.id, data: input.data }),
      );
      setQueued(true);
      setSavedId(row.id);
    }
    try {
      const connection = offline.snapshot();
      if (connection.enabled && connection.ready && !connection.online) {
        await defer();
        return;
      }
      const item = await http("/api/occurrences", occurrenceSummarySchema, input.data);
      setSavedId(item.id);
      setDuplicate(item.reviewFlag === "possible_duplicate");
    } catch (reason) {
      if (codeOf(reason) === "NETWORK" && session && offline.snapshot().enabled) {
        try {
          await defer();
        } catch (error) {
          setError(errorMessage(codeOf(error)));
        }
      } else setError(errorMessage(codeOf(reason)));
    } finally {
      setPending(false);
    }
  }
  function restart() {
    startedAt.current = performance.now();
    measurement.current = undefined;
    setStudent(undefined);
    setManual(false);
    setNewStudent(false);
    setByClass(false);
    setFocusSearch(false);
    setHasSearch(false);
    setClassId("");
    setTypeId("");
    setDescription("");
    setWhen("");
    setChangeTime(false);
    setSigeDone(false);
    setSigeAt("");
    setSavedId("");
    setQueued(false);
    setDuplicate(false);
    setWithdrawn(false);
    setStep(1);
    attempt.current = null;
    lookup.refresh();
  }
  const waiting = queued && !outbox.syncedIds.includes(savedId);
  if (savedId)
    return (
      <section className="task-page">
        <h1 ref={heading} tabIndex={-1}>
          {withdrawn ? ptBR.duplicates.withdrawn : waiting ? ptBR.offline.saved : t.saved}
        </h1>
        <Alert tone="success">
          {withdrawn
            ? ptBR.duplicates.withdrawnHelp
            : waiting
              ? ptBR.offline.savedHelp
              : t.savedHelp}
        </Alert>
        {!withdrawn &&
          !waiting &&
          (duplicate || outbox.reviews.some((item) => item.id === savedId)) && (
            <DuplicateWarning
              id={savedId}
              onDecision={(choice) => {
                setDuplicate(false);
                if (choice === "withdraw") setWithdrawn(true);
              }}
            />
          )}
        <div className="actions">
          <Button onClick={restart}>{t.another}</Button>
          <Link className="button secondary" to="/">
            {ptBR.returnHome}
          </Link>
          {!waiting && !withdrawn && (
            <Link className="text-link" to={`/ocorrencias/${savedId}`}>
              {t.view}
            </Link>
          )}
        </div>
      </section>
    );
  return (
    <section className="task-page" aria-busy={pending}>
      <p className="eyebrow">{ptBR.tiles.register}</p>
      <Stepper current={step} total={3} />
      <h1 ref={heading} tabIndex={-1}>
        {step === 1 ? t.who : step === 2 ? t.what : t.review}
      </h1>
      {error && <Alert tone="error">{error}</Alert>}
      {!lookup.data || !options.data ? (
        <LoadState
          error={lookup.error ?? options.error}
          retry={() => {
            lookup.refresh();
            options.refresh();
          }}
        />
      ) : (
        <div className="task-card">
          {step === 1 &&
            (student ? (
              <div className="selected-student" ref={selectedCard} tabIndex={-1}>
                <p>
                  <strong>{student.fullName}</strong>
                  {" · "}
                  {student.className ?? t.noClass}
                </p>
                {newStudent && <p className="field-hint">{ptBR.students.quickPending}</p>}
                <Button
                  variant="quiet"
                  onClick={() => {
                    setStudent(undefined);
                    setManual(false);
                    setNewStudent(false);
                    setClassId("");
                    setByClass(false);
                    setFocusSearch(true);
                    setHasSearch(false);
                  }}
                >
                  {t.changeStudent}
                </Button>
              </div>
            ) : manual && canCreateStudent ? (
              <ManualStudent
                lookup={lookup.data}
                onSelect={(item, isNew) => {
                  setStudent(item);
                  setNewStudent(isNew);
                  setClassId(item.classId ?? "");
                  setManual(false);
                  setError("");
                }}
                onCancel={() => {
                  setManual(false);
                  setFocusSearch(true);
                }}
              />
            ) : (
              <>
                <p>{byClass ? t.chooseClass : t.whoHelp}</p>
                {!byClass && (
                  <StudentSearch
                    selectedId={undefined}
                    focusOnMount={focusSearch}
                    onQueryChange={setHasSearch}
                    onSelect={(item) => {
                      setStudent(item);
                      setClassId(item.classId ?? "none");
                    }}
                  />
                )}
                {!byClass && !hasSearch && !!lookup.data.recentStudentIds.length && (
                  <fieldset className="choices">
                    <legend>{t.recent}</legend>
                    {lookup.data.recentStudentIds.map((id) => {
                      const item = lookup.data?.students.find((s) => s.id === id);
                      return (
                        item && (
                          <Button
                            key={id}
                            variant="secondary"
                            onClick={() => {
                              setStudent(item);
                              setClassId(item.classId ?? "");
                            }}
                          >
                            {item.fullName}
                            {" · "}
                            {item.className ?? t.noClass}
                          </Button>
                        )
                      );
                    })}
                  </fieldset>
                )}
                <Button
                  variant="quiet"
                  aria-expanded={byClass}
                  onClick={() => {
                    setByClass(!byClass);
                    setHasSearch(false);
                    setFocusSearch(true);
                  }}
                >
                  {byClass ? t.searchName : t.chooseByClass}
                </Button>
                {canCreateStudent && (
                  <Button
                    variant="quiet"
                    onClick={() => {
                      setManual(true);
                      setHasSearch(false);
                      setError("");
                    }}
                  >
                    {ptBR.students.quick}
                  </Button>
                )}
                {byClass && (
                  <>
                    <SelectField
                      label={t.class}
                      value={classId}
                      onChange={(value) => {
                        setClassId(value);
                        setStudent(undefined);
                      }}
                    >
                      <option value="">{t.chooseClass}</option>
                      {lookup.data.classes.map((item) => (
                        <option key={item.id} value={item.id}>
                          {item.name}
                        </option>
                      ))}
                      <option value="none">{t.noClass}</option>
                    </SelectField>
                    {classId && (
                      <ChoiceButtons
                        legend={t.student}
                        value=""
                        options={lookup.data.students
                          .filter((item) =>
                            classId === "none" ? !item.classId : item.classId === classId,
                          )
                          .map((item) => ({ value: item.id, label: item.fullName }))}
                        onChange={(id) =>
                          setStudent(lookup.data?.students.find((item) => item.id === id))
                        }
                      />
                    )}
                  </>
                )}
              </>
            ))}
          {step === 2 && (
            <>
              <p className="selected-student">
                {student?.fullName}
                {" · "}
                {student?.className ?? t.noClass}
              </p>
              <ChoiceButtons
                legend={t.type}
                value={typeId}
                options={options.data.types.map((item) => ({ value: item.id, label: item.name }))}
                onChange={setTypeId}
              />
              <OccurrenceAssistant
                key={session?.user.id ?? ""}
                value={description}
                onChange={setDescription}
                onBusy={setAssistantBusy}
              />
              <div className="time-choice">
                <h2>{t.when}</h2>
                <p>{changeTime ? "" : t.now}</p>
                <Button
                  variant="secondary"
                  onClick={() => {
                    if (!when) setWhen(dateInput(new Date(), zone));
                    setChangeTime(!changeTime);
                  }}
                >
                  {changeTime ? t.now : t.changeTime}
                </Button>
                {changeTime && (
                  <TextField
                    type="datetime-local"
                    label={t.when}
                    value={when}
                    onChange={(e) => setWhen(e.target.value)}
                  />
                )}
              </div>
              <p className="field-hint">{t.schoolZone(zone)}</p>
              {options.data.sigeEnabled && (
                <fieldset className="sige-fields">
                  <label className="checkbox">
                    <input
                      type="checkbox"
                      checked={sigeDone}
                      onChange={(e) => {
                        setSigeDone(e.target.checked);
                        if (!sigeAt) setSigeAt(dateInput(new Date(), zone));
                      }}
                    />
                    {t.sigeDone}
                  </label>
                  {sigeDone && (
                    <TextField
                      type="datetime-local"
                      label={t.sigeDate}
                      value={sigeAt}
                      onChange={(e) => setSigeAt(e.target.value)}
                    />
                  )}
                </fieldset>
              )}
            </>
          )}
          {step === 3 && (
            <>
              <p>{t.reviewHelp}</p>
              {newStudent && <Alert>{ptBR.students.quickPending}</Alert>}
              <dl className="summary">
                <dt>{t.student}</dt>
                <dd>{student?.fullName}</dd>
                <dt>{t.class}</dt>
                <dd>{student?.className ?? t.noClass}</dd>
                <dt>{t.type}</dt>
                <dd>{selectedType?.name}</dd>
                <dt>{t.when}</dt>
                <dd>{attempt.current && formatMoment(attempt.current.occurredAt, zone)}</dd>
                <dt>{t.description}</dt>
                <dd className="prose">{description.trim() || t.noDescription}</dd>
                {options.data.sigeEnabled && sigeDone && (
                  <>
                    <dt>{t.sigeDate}</dt>
                    <dd>{formatMoment(inputToIso(sigeAt, zone) ?? "", zone)}</dd>
                  </>
                )}
              </dl>
            </>
          )}
          {!(step === 1 && manual && canCreateStudent && !student) && (
            <div className="actions">
              <Button disabled={pending || assistantBusy} onClick={step === 3 ? save : forward}>
                {pending ? ptBR.saving : step === 3 ? t.save : t.next}
              </Button>
              {step > 1 && (
                <Button
                  variant="secondary"
                  disabled={pending}
                  onClick={() => {
                    setError("");
                    setStep(step - 1);
                  }}
                >
                  {t.back}
                </Button>
              )}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
