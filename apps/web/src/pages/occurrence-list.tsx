import {
  occurrenceFiltersSchema,
  occurrenceListSchema,
  occurrenceOptionsSchema,
  occurrenceSettingsSchema,
  studentLookupSchema,
} from "@coordenafacil/shared";
import { type FormEvent, useState } from "react";
import { Link, useLocation, useParams } from "react-router-dom";
import { LoadState, OccurrenceCard, SelectField } from "../components/occurrence-fields.tsx";
import { Alert, Button, TextField } from "../components/ui.tsx";
import { OccurrenceAssistantSettings } from "../features/occurrence-assistant/assistant.tsx";
import { codeOf, http } from "../lib/http.ts";
import { useRemote } from "../lib/remote.ts";
import { useSession } from "../lib/session.tsx";
import { errorMessage, ptBR } from "../strings/pt-BR.ts";

const t = ptBR.occurrences;
type Filters = {
  studentId: string;
  typeId: string;
  from: string;
  to: string;
  authorId: string;
  assignedTo: string;
};
const emptyFilters: Filters = {
  studentId: "",
  typeId: "",
  from: "",
  to: "",
  authorId: "",
  assignedTo: "",
};
function SigeSettings({ enabled, refresh }: { enabled: boolean; refresh: () => void }) {
  const [checked, setChecked] = useState(enabled),
    [pending, setPending] = useState(false),
    [message, setMessage] = useState(""),
    [error, setError] = useState("");
  async function save() {
    setPending(true);
    setError("");
    setMessage("");
    try {
      await http("/api/occurrences/settings", occurrenceSettingsSchema, { sigeEnabled: checked });
      setMessage(t.changed);
      refresh();
    } catch (reason) {
      setError(errorMessage(codeOf(reason)));
    } finally {
      setPending(false);
    }
  }
  return (
    <details className="task-card">
      <summary>{t.sigeSettings}</summary>
      <p>{t.sigeHelp}</p>
      {error && <Alert tone="error">{error}</Alert>}
      {message && <Alert tone="success">{message}</Alert>}
      <label className="checkbox">
        <input type="checkbox" checked={checked} onChange={(e) => setChecked(e.target.checked)} />
        {t.sigeEnable}
      </label>
      <Button variant="secondary" disabled={pending} onClick={save}>
        {pending ? ptBR.saving : t.saveSettings}
      </Button>
    </details>
  );
}
export function OccurrenceListPage({
  returns = false,
  history = false,
}: {
  returns?: boolean;
  history?: boolean;
}) {
  const { session } = useSession(),
    location = useLocation(),
    { id } = useParams();
  const manager = session?.user.role !== "teacher";
  const options = useRemote("/api/occurrences/options", occurrenceOptionsSchema);
  const lookup = useRemote("/api/students/lookup", studentLookupSchema);
  const [status, setStatus] = useState(!returns && !history && manager ? "open" : "");
  const [draft, setDraft] = useState(emptyFilters),
    [filters, setFilters] = useState(emptyFilters),
    [page, setPage] = useState(1),
    [error, setError] = useState("");
  const selected = {
    ...filters,
    ...(history ? { studentId: id ?? "" } : {}),
    status,
    ...(returns ? { mineReturns: "true" } : {}),
    page: String(page),
  };
  const query = new URLSearchParams(Object.entries(selected).filter(([, value]) => value !== ""));
  const list = useRemote(`/api/occurrences?${query}`, occurrenceListSchema);
  const title = returns
    ? ptBR.tiles.returns
    : history
      ? t.history
      : manager
        ? ptBR.tiles.followUp
        : ptBR.tiles.mine;
  const student = history ? lookup.data?.students.find((item) => item.id === id) : undefined;
  function apply(event: FormEvent) {
    event.preventDefault();
    if (
      !occurrenceFiltersSchema.safeParse({
        ...Object.fromEntries(Object.entries(draft).filter(([, value]) => value)),
        ...(status ? { status } : {}),
      }).success
    ) {
      setError(ptBR.errors.INVALID_INPUT);
      return;
    }
    setError("");
    setPage(1);
    setFilters(draft);
  }
  return (
    <section className="list-page">
      <h1>{title}</h1>
      {location.state?.duplicateWithdrawn && (
        <Alert tone="success">{ptBR.duplicates.withdrawnHelp}</Alert>
      )}
      <p className="intro">
        {returns ? t.returnsHelp : history ? t.historyHelp : manager ? t.listHelp : t.mineHelp}
      </p>
      {student && (
        <p className="selected-student">
          <strong>{student.fullName}</strong>
          {" · "}
          {student.className ?? t.noClass}
        </p>
      )}
      <div className="actions page-actions">
        {!returns && !history && (
          <Link className="button primary" to="/ocorrencias/nova">
            {ptBR.tiles.register}
          </Link>
        )}
        {(returns || history) && (
          <Link className="button secondary" to="/ocorrencias">
            {t.backToList}
          </Link>
        )}
      </div>
      {!returns && (
        <nav className="status-tabs" aria-label={t.statusLabel}>
          {["", "open", "in_progress", "resolved"].map((value) => (
            <Button
              key={value}
              variant="secondary"
              aria-pressed={status === value}
              onClick={() => {
                setStatus(value);
                setPage(1);
              }}
            >
              {value ? t.status[value as keyof typeof t.status] : t.allStatuses}
            </Button>
          ))}
        </nav>
      )}
      {options.data && lookup.data && !returns && (
        <details className="filter-panel">
          <summary>{t.filters}</summary>
          <form onSubmit={apply}>
            {error && <Alert tone="error">{error}</Alert>}
            <div className="filter-grid">
              {!history && (
                <SelectField
                  label={t.student}
                  value={draft.studentId}
                  onChange={(studentId) => setDraft({ ...draft, studentId })}
                >
                  <option value="">{t.allStudents}</option>
                  {lookup.data.students.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.fullName}
                      {" · "}
                      {item.className ?? t.noClass}
                    </option>
                  ))}
                </SelectField>
              )}
              <SelectField
                label={t.type}
                value={draft.typeId}
                onChange={(typeId) => setDraft({ ...draft, typeId })}
              >
                <option value="">{t.allTypes}</option>
                {options.data.types.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.name}
                  </option>
                ))}
              </SelectField>
              <TextField
                label={t.from}
                type="date"
                value={draft.from}
                onChange={(e) => setDraft({ ...draft, from: e.target.value })}
              />
              <TextField
                label={t.to}
                type="date"
                value={draft.to}
                onChange={(e) => setDraft({ ...draft, to: e.target.value })}
              />
              {manager && (
                <>
                  <SelectField
                    label={t.author}
                    value={draft.authorId}
                    onChange={(authorId) => setDraft({ ...draft, authorId })}
                  >
                    <option value="">{t.allActors}</option>
                    {options.data.actors.map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.name}
                      </option>
                    ))}
                  </SelectField>
                  <SelectField
                    label={t.assignee}
                    value={draft.assignedTo}
                    onChange={(assignedTo) => setDraft({ ...draft, assignedTo })}
                  >
                    <option value="">{t.allActors}</option>
                    {options.data.actors
                      .filter((item) => item.role !== "teacher")
                      .map((item) => (
                        <option key={item.id} value={item.id}>
                          {item.name}
                        </option>
                      ))}
                  </SelectField>
                </>
              )}
            </div>
            <div className="actions">
              <Button type="submit">{t.applyFilters}</Button>
              <Button
                variant="secondary"
                onClick={() => {
                  setDraft(emptyFilters);
                  setFilters(emptyFilters);
                  setError("");
                  setPage(1);
                }}
              >
                {t.clearFilters}
              </Button>
            </div>
          </form>
        </details>
      )}
      {!list.data || !options.data ? (
        <LoadState
          error={list.error ?? options.error}
          retry={() => {
            list.refresh();
            options.refresh();
          }}
        />
      ) : list.data.items.length ? (
        <>
          <ul className="occurrence-list">
            {list.data.items.map((item) => (
              <OccurrenceCard
                key={item.id}
                item={item}
                timezone={options.data?.timezone ?? "America/Sao_Paulo"}
              />
            ))}
          </ul>
          <nav className="actions pagination" aria-label={t.page(page)}>
            {page > 1 && (
              <Button variant="secondary" onClick={() => setPage(page - 1)}>
                {t.previous}
              </Button>
            )}
            <span>{t.page(page)}</span>
            {list.data.hasMore && (
              <Button variant="secondary" onClick={() => setPage(page + 1)}>
                {t.more}
              </Button>
            )}
          </nav>
        </>
      ) : (
        <Alert>{returns ? t.emptyReturns : t.empty}</Alert>
      )}
      {session?.user.role === "direction" && options.data && !returns && !history && (
        <>
          <SigeSettings enabled={options.data.sigeEnabled} refresh={options.refresh} />
          <OccurrenceAssistantSettings />
        </>
      )}
    </section>
  );
}
