import {
  type DashboardItem,
  type DashboardKind,
  type DashboardSettings,
  dashboardKindSchema,
  dashboardListSchema,
  dashboardSchema,
  dashboardSettingsSchema,
  studentTimelineSchema,
} from "@coordenafacil/shared";
import { type FormEvent, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { LoadState } from "../components/occurrence-fields.tsx";
import { Alert, Button, TextField } from "../components/ui.tsx";
import { codeOf, http } from "../lib/http.ts";
import { useRemote } from "../lib/remote.ts";
import { formatMoment } from "../lib/school-time.ts";
import { useSession } from "../lib/session.tsx";
import { errorMessage, ptBR } from "../strings/pt-BR.ts";

const t = ptBR.dashboard;
function title(kind: DashboardKind, settings: DashboardSettings) {
  return kind === "repeated"
    ? t.repeated(settings.repeatThreshold)
    : kind === "overdue"
      ? t.overdue(settings.overdueDays)
      : t[kind];
}
function Limits({ value, refresh }: { value: DashboardSettings; refresh: () => void }) {
  const [draft, setDraft] = useState({
      repeatThreshold: String(value.repeatThreshold),
      overdueDays: String(value.overdueDays),
    }),
    [pending, setPending] = useState(false),
    [message, setMessage] = useState(""),
    [error, setError] = useState("");
  async function save(event: FormEvent) {
    event.preventDefault();
    const parsed = dashboardSettingsSchema.safeParse({
      repeatThreshold: Number(draft.repeatThreshold),
      overdueDays: Number(draft.overdueDays),
    });
    setMessage("");
    setError("");
    if (!parsed.success) {
      setError(ptBR.errors.INVALID_INPUT);
      return;
    }
    setPending(true);
    try {
      await http("/api/dashboard/settings", dashboardSettingsSchema, parsed.data);
      setMessage(t.saved);
      refresh();
    } catch (reason) {
      setError(errorMessage(codeOf(reason)));
    } finally {
      setPending(false);
    }
  }
  return (
    <details className="task-card">
      <summary>{t.settings}</summary>
      <p>{t.rules}</p>
      <form onSubmit={save}>
        {error && <Alert tone="error">{error}</Alert>}
        {message && <Alert tone="success">{message}</Alert>}
        <TextField
          label={t.repeatThreshold}
          type="number"
          min={1}
          max={100}
          step={1}
          required
          value={draft.repeatThreshold}
          onChange={(e) => setDraft({ ...draft, repeatThreshold: e.target.value })}
        />
        <TextField
          label={t.overdueDays}
          type="number"
          min={1}
          max={365}
          step={1}
          required
          value={draft.overdueDays}
          onChange={(e) => setDraft({ ...draft, overdueDays: e.target.value })}
        />
        <Button type="submit" disabled={pending}>
          {pending ? ptBR.saving : t.save}
        </Button>
      </form>
    </details>
  );
}
export function DashboardPage() {
  const remote = useRemote("/api/dashboard", dashboardSchema),
    { session } = useSession();
  return (
    <section className="list-page dashboard-page">
      <h1>{t.title}</h1>
      <p className="intro">{t.intro}</p>
      <div className="actions">
        <Link className="button secondary" to="/ocorrencias">
          {t.all}
        </Link>
        <Link className="button secondary" to="/meus-retornos">
          {ptBR.tiles.returns}
        </Link>
        <Link className="button secondary" to="/painel/estatisticas">
          {ptBR.statistics.title}
        </Link>
      </div>
      {!remote.data ? (
        <LoadState error={remote.error} retry={remote.refresh} />
      ) : (
        <>
          {[false, true].map((alerts) => (
            <section key={String(alerts)} aria-label={alerts ? t.alerts : t.statuses}>
              <h2>{alerts ? t.alerts : t.statuses}</h2>
              <div className="dashboard-counters">
                {remote.data?.counters
                  .filter(
                    ({ kind }) => alerts !== ["open", "in_progress", "resolved"].includes(kind),
                  )
                  .map(({ kind, count }) => (
                    <Link key={kind} className="dashboard-counter" to={`/painel/${kind}`}>
                      <strong>{count}</strong>
                      <span>
                        {title(
                          kind,
                          remote.data?.settings ?? { repeatThreshold: 3, overdueDays: 7 },
                        )}
                      </span>
                    </Link>
                  ))}
              </div>
            </section>
          ))}
          <p className="field-hint">{t.refreshed}</p>
          {session?.user.role === "direction" && (
            <Limits value={remote.data.settings} refresh={remote.refresh} />
          )}
        </>
      )}
    </section>
  );
}
function Records({
  items,
  timezone,
  history = false,
}: {
  items: DashboardItem[];
  timezone: string;
  history?: boolean;
}) {
  return (
    <ul className="occurrence-list timeline-list">
      {items.map((item) => (
        <li className="task-card" key={`${item.kind}:${item.id}`}>
          <h2 className="record-title">
            {!history && (
              <>
                <strong>{item.studentName}</strong>
                {" · "}
              </>
            )}
            {item.kind === "student"
              ? t.count(item.count ?? 0)
              : item.kind === "certificate"
                ? t.certificate
                : item.title}
          </h2>
          <p>
            {item.kind === "occurrence"
              ? t.occurrence
              : item.kind === "certificate"
                ? t.certificate
                : ptBR.occurrences.history}
            {" · "}
            <time dateTime={item.at}>{formatMoment(item.at, timezone)}</time>
            {item.status && ` · ${ptBR.occurrences.status[item.status]}`}
          </p>
          <div className="actions">
            <Link
              className="button primary"
              to={
                item.kind === "student"
                  ? `/alunos/${item.studentId}/historico`
                  : item.kind === "certificate"
                    ? `/atestados/${item.id}`
                    : `/ocorrencias/${item.id}`
              }
            >
              {item.kind === "student"
                ? ptBR.occurrences.history
                : item.kind === "certificate"
                  ? ptBR.certificates.open
                  : ptBR.occurrences.view}
            </Link>
            {!history && item.kind !== "student" && (
              <Link className="button secondary" to={`/alunos/${item.studentId}/historico`}>
                {ptBR.occurrences.history}
              </Link>
            )}
          </div>
        </li>
      ))}
    </ul>
  );
}
function Pagination({
  page,
  total,
  hasMore,
  setPage,
}: {
  page: number;
  total: number;
  hasMore: boolean;
  setPage: (n: number) => void;
}) {
  return (
    <nav className="actions pagination" aria-label={ptBR.occurrences.page(page)}>
      <Button variant="secondary" disabled={page === 1} onClick={() => setPage(page - 1)}>
        {ptBR.occurrences.previous}
      </Button>
      <span>{ptBR.students.pageOf(page, Math.max(1, Math.ceil(total / 20)))}</span>
      <Button variant="secondary" disabled={!hasMore} onClick={() => setPage(page + 1)}>
        {ptBR.occurrences.more}
      </Button>
    </nav>
  );
}
export function DashboardListPage() {
  const { kind } = useParams(),
    parsed = dashboardKindSchema.safeParse(kind),
    [page, setPage] = useState(1);
  const remote = useRemote(
    `/api/dashboard/list?kind=${parsed.success ? parsed.data : "invalid"}&page=${page}`,
    dashboardListSchema,
  );
  return (
    <section className="list-page">
      <h1>{remote.data && parsed.success ? title(parsed.data, remote.data.settings) : t.title}</h1>
      <Link className="button secondary" to="/painel">
        {t.back}
      </Link>
      {!remote.data || remote.pending ? (
        <LoadState error={remote.error} retry={remote.refresh} />
      ) : (
        <>
          <p role="status">{t.total(remote.data.total)}</p>
          {remote.data.items.length ? (
            <Records items={remote.data.items} timezone={remote.data.timezone} />
          ) : (
            <Alert>{t.empty}</Alert>
          )}
          <Pagination {...remote.data} setPage={setPage} />
        </>
      )}
    </section>
  );
}
export function StudentTimelinePage() {
  const { id } = useParams(),
    [page, setPage] = useState(1);
  const remote = useRemote(`/api/students/${id}/timeline?page=${page}`, studentTimelineSchema);
  return (
    <section className="list-page">
      <h1>{ptBR.occurrences.history}</h1>
      <p className="intro">{t.historyHelp}</p>
      <div className="actions">
        <Link className="button secondary" to={`/alunos/${id}`}>
          {t.historyBack}
        </Link>
        <Link className="button secondary" to="/painel">
          {t.back}
        </Link>
      </div>
      {!remote.data || remote.pending ? (
        <LoadState error={remote.error} retry={remote.refresh} />
      ) : (
        <>
          <h2>{remote.data.studentName}</h2>
          {remote.data.items.length ? (
            <Records items={remote.data.items} timezone={remote.data.timezone} history />
          ) : (
            <Alert>{t.historyEmpty}</Alert>
          )}
          <Pagination {...remote.data} setPage={setPage} />
        </>
      )}
    </section>
  );
}
