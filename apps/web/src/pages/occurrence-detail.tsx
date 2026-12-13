import {
  followUpSchema,
  type OccurrenceDetail,
  type OccurrenceOptions,
  occurrenceDetailSchema,
  occurrenceNoteSchema,
  occurrenceOptionsSchema,
  statusChangeSchema,
} from "@coordenafacil/shared";
import { type FormEvent, useEffect, useState } from "react";
import { Link, NavLink, useNavigate, useParams } from "react-router-dom";
import { z } from "zod";
import { DuplicateWarning } from "../components/duplicate-warning.tsx";
import { LoadState, ReturnField, ReturnLabel, Summary } from "../components/occurrence-fields.tsx";
import { Alert, Button, ConfirmDialog, TextArea } from "../components/ui.tsx";
import { codeOf, http } from "../lib/http.ts";
import { useRemote } from "../lib/remote.ts";
import { formatMoment } from "../lib/school-time.ts";
import { useSession } from "../lib/session.tsx";
import { offline } from "../offline/runtime.ts";
import { errorMessage, ptBR } from "../strings/pt-BR.ts";

const t = ptBR.occurrences;
function Detail({
  data,
  options,
  refresh,
  view,
}: {
  data: OccurrenceDetail;
  options: OccurrenceOptions;
  refresh: () => void;
  view: "summary" | "follow-up" | "history";
}) {
  const { session } = useSession(),
    navigate = useNavigate(),
    item = data.occurrence;
  const manager = session?.user.role === "direction" || session?.user.role === "coordination";
  const editable =
    manager ||
    (session?.user.id === item.createdBy &&
      Date.now() - Date.parse(item.createdAt) <= 24 * 60 * 60 * 1000);
  useEffect(() => {
    if (item.createdBy === session?.user.id && item.reviewFlag === "none")
      void offline.completeReview(item.id);
  }, [item.createdBy, item.reviewFlag, item.id, session?.user.id]);
  const [due, setDue] = useState(item.followUpDueDate ?? ""),
    [note, setNote] = useState(""),
    [error, setError] = useState(""),
    [message, setMessage] = useState(""),
    [pending, setPending] = useState(false),
    [confirm, setConfirm] = useState(false);
  async function act(suffix: string, body: unknown, message: string = t.changed) {
    if (pending) return false;
    setPending(true);
    setMessage("");
    setError("");
    try {
      if (suffix === "status")
        await http(`/api/occurrences/${item.id}/status`, statusChangeSchema, body);
      else await http(`/api/occurrences/${item.id}/${suffix}`, z.undefined(), body);
      setMessage(message);
      refresh();
      return true;
    } catch (reason) {
      setError(errorMessage(codeOf(reason)));
      return false;
    } finally {
      setPending(false);
    }
  }
  async function addNote(event: FormEvent) {
    event.preventDefault();
    const parsed = occurrenceNoteSchema.safeParse({ text: note });
    if (!parsed.success) {
      setError(t.emptyNote);
      return;
    }
    if (await act("notes", parsed.data, t.noteSaved)) setNote("");
  }
  function saveReturn() {
    const parsed = followUpSchema.safeParse({ followUpDueDate: due || null });
    if (!parsed.success) {
      setError(t.invalidDate);
      return;
    }
    void act("follow-up", parsed.data);
  }
  const timeline = [
    ...data.events
      .filter((event) => !["occurrence.note", "occurrence.note.create"].includes(event.action))
      .map((event) => ({
        id: `event-${event.id}`,
        at: event.at,
        author: event.actorName ?? t.system,
        title: t.events[event.action as keyof typeof t.events] ?? t.events["occurrence.update"],
        text: "",
      })),
    ...data.notes.map((note) => ({
      id: note.id,
      at: note.createdAt,
      author: note.authorName,
      title: t.note,
      text: note.text,
    })),
  ].sort((a, b) => a.at.localeCompare(b.at) || a.id.localeCompare(b.id));
  return (
    <section className="detail-page">
      <h1>{t.detail}</h1>
      <p className="record-title">
        {item.studentName} · {item.className ?? t.noClass}
      </p>
      <p className="case-status badge">{t.state[item.status]}</p>
      <nav className="actions case-nav" aria-label={t.detail}>
        <NavLink className="button secondary" end to={`/ocorrencias/${item.id}`}>
          {t.overview}
        </NavLink>
        {manager && (
          <NavLink className="button secondary" to={`/ocorrencias/${item.id}/acompanhar`}>
            {t.followUpTab}
          </NavLink>
        )}
        <NavLink className="button secondary" to={`/ocorrencias/${item.id}/historico`}>
          {t.caseHistory}
        </NavLink>
      </nav>
      {manager && item.reviewFlag === "possible_duplicate" && (
        <p className="badge">{ptBR.duplicates.badge}</p>
      )}
      {item.createdBy === session?.user.id && item.reviewFlag === "possible_duplicate" && (
        <DuplicateWarning
          id={item.id}
          onDecision={(choice) => {
            if (choice === "withdraw")
              navigate("/ocorrencias", { replace: true, state: { duplicateWithdrawn: true } });
            else refresh();
          }}
        />
      )}
      <div className="actions page-actions">
        <Link className="button secondary" to="/ocorrencias">
          {t.backToList}
        </Link>
      </div>
      {error && <Alert tone="error">{error}</Alert>}
      {message && <Alert tone="success">{message}</Alert>}
      {view === "summary" && (
        <>
          <div className="task-card">
            <h2>{t.overview}</h2>
            <Summary item={item} timezone={options.timezone} sigeEnabled={options.sigeEnabled} />
          </div>
          {manager && (
            <Link className="button primary" to={`/ocorrencias/${item.id}/acompanhar`}>
              {t.followUp}
            </Link>
          )}
        </>
      )}
      {view === "follow-up" && manager && (
        <>
          <h2>{t.followUpTab}</h2>
          <p>{t.followUpHelp}</p>
          <section className="task-card" aria-label={t.assignee}>
            <h2>{t.assignee}</h2>
            <p>{item.assignedName ?? t.unassigned}</p>
            <p>
              <ReturnLabel date={item.followUpDueDate} timezone={options.timezone} />
            </p>
            {manager && item.status !== "resolved" && (
              <>
                {item.assignedTo !== session?.user.id && (
                  <Button disabled={pending} onClick={() => void act("assign", {}, t.assumed)}>
                    {t.assume}
                  </Button>
                )}
                <ReturnField value={due} onChange={setDue} timezone={options.timezone} />
                <Button variant="secondary" disabled={pending} onClick={saveReturn}>
                  {t.saveReturn}
                </Button>
              </>
            )}
          </section>
          <section className="task-card">
            <h2>{t.noteTitle}</h2>
            <form onSubmit={addNote}>
              <TextArea
                label={t.note}
                value={note}
                maxLength={3000}
                onChange={(e) => setNote(e.target.value)}
              />
              <p className="field-hint">{t.noteHint}</p>
              <Button type="submit" variant="secondary" disabled={pending}>
                {pending ? ptBR.saving : t.saveNote}
              </Button>
            </form>
            <Link className="text-link" to={`/ocorrencias/${item.id}/historico`}>
              {t.seeCaseHistory}
            </Link>
          </section>
          <section className="task-card">
            <h2>{t.statusLabel}</h2>
            <p>{t.state[item.status]}</p>
            {item.status === "open" && item.assignedTo === session?.user.id && (
              <Button
                disabled={pending}
                onClick={() => void act("status", { status: "in_progress" })}
              >
                {t.start}
              </Button>
            )}
            {item.status === "in_progress" && (
              <Button disabled={pending} onClick={() => void act("status", { status: "resolved" })}>
                {t.resolve}
              </Button>
            )}
            {item.status === "resolved" && (
              <Button disabled={pending} onClick={() => void act("status", { status: "open" })}>
                {t.reopen}
              </Button>
            )}
          </section>
        </>
      )}
      {view === "history" && (
        <section className="task-card">
          <h2>{t.timeline}</h2>
          {timeline.length ? (
            <ol className="timeline">
              {timeline.map((entry) => (
                <li key={entry.id}>
                  <p className="field-hint">
                    <time dateTime={entry.at}>{formatMoment(entry.at, options.timezone)}</time>
                    {" · "}
                    {entry.author}
                  </p>
                  <h3>{entry.title}</h3>
                  {entry.text && <p className="prose">{entry.text}</p>}
                </li>
              ))}
            </ol>
          ) : (
            <p>{t.noTimeline}</p>
          )}
        </section>
      )}
      {(manager || editable) && (
        <section className="task-card" aria-label={t.tools}>
          <h2>{t.tools}</h2>
          <div className="actions">
            {manager && (
              <Link className="button secondary" to={`/documentos/ocorrencia/${item.id}`}>
                {ptBR.documents.reportShortcut}
              </Link>
            )}
            {manager && (
              <Link className="button secondary" to={`/alunos/${item.studentId}/historico`}>
                {t.historyLink}
              </Link>
            )}
            {editable && (
              <Link className="button secondary" to={`/ocorrencias/${item.id}/corrigir`}>
                {t.edit}
              </Link>
            )}
          </div>
        </section>
      )}
      {manager && view === "summary" && (
        <details className="danger-zone">
          <summary>{t.administration}</summary>
          <p>{t.administrationHelp}</p>
          <Button variant="quiet" disabled={pending} onClick={() => setConfirm(true)}>
            {t.delete}
          </Button>
        </details>
      )}
      <ConfirmDialog
        open={confirm}
        title={t.deleteTitle}
        confirmLabel={t.confirmDelete}
        onCancel={() => setConfirm(false)}
        onConfirm={async () => {
          if (await act("delete", {})) navigate("/ocorrencias", { replace: true });
          setConfirm(false);
        }}
      >
        <p>{t.deleteHelp}</p>
      </ConfirmDialog>
    </section>
  );
}
export function OccurrenceDetailPage({
  view = "summary",
}: {
  view?: "summary" | "follow-up" | "history";
}) {
  const { id } = useParams();
  const detail = useRemote(`/api/occurrences/${id}`, occurrenceDetailSchema);
  const options = useRemote("/api/occurrences/options", occurrenceOptionsSchema);
  if (!detail.data || !options.data)
    return (
      <section>
        <h1>{t.detail}</h1>
        <LoadState
          error={detail.error ?? options.error}
          retry={() => {
            detail.refresh();
            options.refresh();
          }}
        />
        <Link className="text-link" to="/ocorrencias">
          {t.backToList}
        </Link>
      </section>
    );
  return (
    <Detail
      key={`${id}:${view}`}
      data={detail.data}
      options={options.data}
      refresh={detail.refresh}
      view={view}
    />
  );
}
