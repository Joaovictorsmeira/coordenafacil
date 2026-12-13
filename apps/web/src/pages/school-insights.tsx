import { noticesSchema, statisticsQuerySchema, statisticsSchema } from "@coordenafacil/shared";
import { type FormEvent, useState } from "react";
import { Link } from "react-router-dom";
import { LoadState } from "../components/occurrence-fields.tsx";
import { Alert, Button, TextField } from "../components/ui.tsx";
import { useRemote } from "../lib/remote.ts";
import { formatDay, formatMoment } from "../lib/school-time.ts";
import { ptBR } from "../strings/pt-BR.ts";

const t = ptBR.statistics;
function Bars({
  title,
  help,
  items,
}: {
  title: string;
  help?: string;
  items: { label: string; count: number }[];
}) {
  const max = Math.max(1, ...items.map((item) => item.count));
  return (
    <section className="task-card" aria-label={title}>
      <h2>{title}</h2>
      {help && <p className="field-hint">{help}</p>}
      {!items.some((item) => item.count > 0) ? (
        <p>{t.empty}</p>
      ) : (
        <ul className="statistics-bars">
          {items.map((item) => (
            <li key={item.label}>
              <div>
                <span>{item.label}</span>
                <strong>{t.quantity(item.count)}</strong>
              </div>
              <div className="bar-track" aria-hidden="true">
                <div className="bar-fill" style={{ width: `${(item.count / max) * 100}%` }} />
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
export function StatisticsPage() {
  const [draft, setDraft] = useState<{ from: string; to: string }>(),
    [query, setQuery] = useState(""),
    [error, setError] = useState("");
  const remote = useRemote(`/api/dashboard/statistics${query}`, statisticsSchema);
  const data = remote.data;
  const period = draft ?? { from: data?.from ?? "", to: data?.to ?? "" };
  function apply(event: FormEvent) {
    event.preventDefault();
    const parsed = statisticsQuerySchema.safeParse(period);
    if (!parsed.success) {
      setError(t.invalidPeriod);
      return;
    }
    setError("");
    setQuery(`?${new URLSearchParams(period)}`);
    remote.refresh();
  }
  return (
    <section className="list-page">
      <h1>{t.title}</h1>
      <p className="intro">{t.intro}</p>
      <Link className="button secondary" to="/painel">
        {ptBR.dashboard.back}
      </Link>
      <form className="task-card" onSubmit={apply}>
        <h2>{t.period}</h2>
        <div className="filter-grid">
          <TextField
            label={t.from}
            type="date"
            required
            value={period.from}
            onChange={(e) => setDraft({ ...period, from: e.target.value })}
          />
          <TextField
            label={t.to}
            type="date"
            required
            value={period.to}
            onChange={(e) => setDraft({ ...period, to: e.target.value })}
          />
        </div>
        <p className="field-hint">{t.rangeHelp}</p>
        {error && <Alert tone="error">{error}</Alert>}
        <div className="actions">
          <Button type="submit">{t.apply}</Button>
          <Button
            variant="secondary"
            onClick={() => {
              setQuery("");
              setDraft(undefined);
              setError("");
              remote.refresh();
            }}
          >
            {t.last30}
          </Button>
        </div>
      </form>
      {!data || remote.pending ? (
        <LoadState error={remote.error} retry={remote.refresh} />
      ) : (
        <>
          <p role="status">
            {formatDay(data.from)} — {formatDay(data.to)} · {data.timezone}
          </p>
          <div className="dashboard-counters">
            <div className="dashboard-counter">
              <strong>{data.occurrences}</strong>
              <span>{t.occurrences}</span>
            </div>
            <div className="dashboard-counter">
              <strong>{data.certificates}</strong>
              <span>{t.certificates}</span>
            </div>
          </div>
          <Bars
            title={t.types}
            items={data.types.map((item) => ({ label: item.label, count: item.count }))}
          />
          <Bars
            title={t.weekdays}
            help={t.occurrenceHelp}
            items={[1, 2, 3, 4, 5, 6, 0].map((day) => ({
              label: t.days[day] ?? "",
              count: data.weekdays.find((row) => row.day === day)?.occurrences ?? 0,
            }))}
          />
          <Bars
            title={t.certificateWeekdays}
            help={t.certificateHelp}
            items={[1, 2, 3, 4, 5, 6, 0].map((day) => ({
              label: t.days[day] ?? "",
              count: data.weekdays.find((row) => row.day === day)?.certificates ?? 0,
            }))}
          />
        </>
      )}
    </section>
  );
}
export function NoticesPage() {
  const [page, setPage] = useState(1),
    remote = useRemote(`/api/notices?page=${page}`, noticesSchema),
    data = remote.data;
  const n = ptBR.notices;
  return (
    <section className="list-page">
      <h1>{n.title}</h1>
      <p className="intro">{n.intro}</p>
      {!data || remote.pending ? (
        <LoadState error={remote.error} retry={remote.refresh} />
      ) : (
        <>
          {!data.counts.some((item) => item.count > 0) && <Alert tone="success">{n.empty}</Alert>}
          <div className="dashboard-counters">
            {data.counts
              .filter((item) => item.kind !== "reviews" && item.count > 0)
              .map((item) => (
                <Link
                  className="dashboard-counter"
                  key={item.kind}
                  to={item.kind === "returns" ? "/meus-retornos" : `/painel/${item.kind}`}
                >
                  <strong>{item.count}</strong>
                  <span>{n[item.kind]}</span>
                  <span className="button secondary">{n.open}</span>
                </Link>
              ))}
          </div>
          {data.reviews.total > 0 && (
            <section aria-label={n.reviews}>
              <h2>{n.reviews}</h2>
              <p>{n.count(data.reviews.total)}</p>
              <ul className="occurrence-list">
                {data.reviews.items.map((item) => (
                  <li className="occurrence-card" key={item.id}>
                    <h3 className="record-title">{item.studentName}</h3>
                    <p>
                      {item.title} · {formatMoment(item.at, data.timezone)}
                    </p>
                    <Link className="button primary" to={`/ocorrencias/${item.id}`}>
                      {ptBR.duplicates.openReview}
                    </Link>
                  </li>
                ))}
              </ul>
              <nav className="actions pagination" aria-label={ptBR.students.pagination}>
                <Button variant="secondary" disabled={page === 1} onClick={() => setPage(page - 1)}>
                  {ptBR.occurrences.previous}
                </Button>
                <span>{ptBR.students.pageOf(page, Math.ceil(data.reviews.total / 20))}</span>
                <Button
                  variant="secondary"
                  disabled={!data.reviews.hasMore}
                  onClick={() => setPage(page + 1)}
                >
                  {ptBR.occurrences.more}
                </Button>
              </nav>
            </section>
          )}
        </>
      )}
    </section>
  );
}
