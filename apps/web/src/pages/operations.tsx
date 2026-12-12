import {
  anonymizeResultSchema,
  auditActions,
  auditListSchema,
  metricSummarySchema,
  retentionPreviewSchema,
  retentionSettingsSchema,
} from "@coordenafacil/shared";
import { type FormEvent, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { z } from "zod";
import { LoadState, SelectField } from "../components/occurrence-fields.tsx";
import { Alert, Button, ConfirmDialog, TextField } from "../components/ui.tsx";
import { codeOf, downloadPrivateFile, http } from "../lib/http.ts";
import { useRemote } from "../lib/remote.ts";
import { formatMoment } from "../lib/school-time.ts";
import { useSession } from "../lib/session.tsx";
import { errorMessage, ptBR } from "../strings/pt-BR.ts";

const t = ptBR.operations;
export function OperationsPage() {
  return (
    <section>
      <h1>{t.title}</h1>
      <p className="intro">{t.intro}</p>
      <div className="tiles">
        {[
          ["/alunos", t.data],
          ["/administracao/auditoria", t.audit],
          ["/administracao/metricas", t.metrics],
          ["/administracao/retencao", t.retention],
        ].map(([path, label]) => (
          <Link key={path} className="tile" to={path ?? "/"}>
            {label}
          </Link>
        ))}
      </div>
    </section>
  );
}
export function PrivacyNoticePage() {
  return (
    <section className="list-page">
      <h1>{t.privacy}</h1>
      <Alert>{t.draft}</Alert>
      <p>{t.privacyText}</p>
      <p>{t.privacyMore}</p>
      <p>{t.privacyServices}</p>
      <p>{t.privacyReview}</p>
    </section>
  );
}
export function StudentPrivacyActions({ id }: { id: string }) {
  const { session } = useSession(),
    navigate = useNavigate(),
    [confirm, setConfirm] = useState(false),
    [pending, setPending] = useState(false),
    [error, setError] = useState("");
  if (session?.user.role !== "direction") return null;
  async function exportData(format: "json" | "pdf") {
    setError("");
    setPending(true);
    try {
      await downloadPrivateFile(
        `/api/privacy/students/${id}/export?format=${format}`,
        `dados-${id}.${format}`,
      );
    } catch (e) {
      setError(errorMessage(codeOf(e)));
    } finally {
      setPending(false);
    }
  }
  async function erase() {
    setPending(true);
    setError("");
    try {
      const result = await http(`/api/privacy/students/${id}/anonymize`, anonymizeResultSchema, {
        confirm: true,
      });
      navigate("/administracao/retencao", {
        state: { anonymized: true, pendingFiles: result.pendingFiles },
      });
    } catch (e) {
      setError(errorMessage(codeOf(e)));
    } finally {
      setPending(false);
    }
  }
  return (
    <details className="task-card">
      <summary>{t.export}</summary>
      <p>{t.exportHelp}</p>
      {error && <Alert tone="error">{error}</Alert>}
      <div className="actions">
        <Button variant="secondary" disabled={pending} onClick={() => void exportData("json")}>
          {t.json}
        </Button>
        <Button variant="secondary" disabled={pending} onClick={() => void exportData("pdf")}>
          {t.pdf}
        </Button>
      </div>
      <Button variant="secondary" disabled={pending} onClick={() => setConfirm(true)}>
        {t.erase}
      </Button>
      <ConfirmDialog
        open={confirm}
        title={t.eraseTitle}
        className="privacy-confirm"
        contentTabIndex={0}
        cancelDisabled={pending}
        confirmLabel={t.erase}
        confirmDisabled={pending}
        onConfirm={() => void erase()}
        onCancel={() => {
          if (!pending) setConfirm(false);
        }}
      >
        <p>{t.eraseHelp}</p>
      </ConfirmDialog>
    </details>
  );
}
export function AuditPage() {
  const [draft, setDraft] = useState({ actorId: "", action: "", from: "", to: "" }),
    [query, setQuery] = useState(""),
    [page, setPage] = useState(1);
  const remote = useRemote(`/api/audit?${query}&page=${page}`, auditListSchema);
  function apply(e: FormEvent) {
    e.preventDefault();
    setPage(1);
    setQuery(new URLSearchParams(Object.entries(draft).filter(([, v]) => v)).toString());
  }
  return (
    <section className="list-page">
      <h1>{t.audit}</h1>
      <Link to="/administracao">{t.back}</Link>
      <details className="filter-panel">
        <summary>{ptBR.occurrences.filters}</summary>
        <form onSubmit={apply}>
          <SelectField
            label={t.person}
            value={draft.actorId}
            onChange={(actorId) => setDraft({ ...draft, actorId })}
          >
            <option value="">{t.allPeople}</option>
            {remote.data?.actors.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name}
              </option>
            ))}
          </SelectField>
          <SelectField
            label={t.action}
            value={draft.action}
            onChange={(action) => setDraft({ ...draft, action })}
          >
            <option value="">{t.allActions}</option>
            {auditActions.map((action) => (
              <option key={action} value={action}>
                {actionLabel(action)}
              </option>
            ))}
          </SelectField>
          <TextField
            type="date"
            label={t.from}
            value={draft.from}
            onChange={(e) => setDraft({ ...draft, from: e.target.value })}
          />
          <TextField
            type="date"
            label={t.to}
            value={draft.to}
            onChange={(e) => setDraft({ ...draft, to: e.target.value })}
          />
          <Button type="submit">{t.apply}</Button>
        </form>
      </details>
      {!remote.data || remote.pending ? (
        <LoadState error={remote.error} retry={remote.refresh} />
      ) : (
        <>
          <ul className="occurrence-list">
            {remote.data.items.map((item) => (
              <li className="task-card" key={item.id}>
                <strong>{actionLabel(item.action)}</strong>
                <p>
                  {item.actorName ?? t.noActor}
                  {" · "}
                  {formatMoment(item.at, remote.data?.timezone ?? "America/Sao_Paulo")}
                </p>
                {item.entityId && (
                  <details>
                    <summary>{t.recordId}</summary>
                    <code>{item.entityId}</code>
                  </details>
                )}
              </li>
            ))}
          </ul>
          {!remote.data.items.length && <Alert>{t.empty}</Alert>}
          <nav className="actions pagination" aria-label={t.page(page)}>
            <Button variant="secondary" disabled={page === 1} onClick={() => setPage(page - 1)}>
              {t.previous}
            </Button>
            <span>{t.page(page)}</span>
            <Button
              variant="secondary"
              disabled={!remote.data.hasMore}
              onClick={() => setPage(page + 1)}
            >
              {t.next}
            </Button>
          </nav>
        </>
      )}
    </section>
  );
}
function actionLabel(action: string) {
  return (
    (ptBR.auditActions as Record<string, string>)[action] ??
    (ptBR.occurrences.events as Record<string, string>)[action] ??
    t.otherAction
  );
}
export function MetricsPage() {
  const remote = useRemote("/api/metrics", metricSummarySchema),
    [error, setError] = useState("");
  async function download() {
    try {
      await downloadPrivateFile("/api/metrics/export", "metricas.csv");
    } catch (e) {
      setError(errorMessage(codeOf(e)));
    }
  }
  return (
    <section className="list-page">
      <h1>{t.metrics}</h1>
      <p>{t.metricHelp}</p>
      <Link to="/administracao">{t.back}</Link>
      {error && <Alert tone="error">{error}</Alert>}
      {!remote.data ? (
        <LoadState error={remote.error} retry={remote.refresh} />
      ) : (
        <>
          <p>{t.metricCount(remote.data.count)}</p>
          <p>
            {remote.data.averageMs === null
              ? t.noMetrics
              : t.average(
                  (remote.data.averageMs / 1000).toLocaleString("pt-BR", {
                    maximumFractionDigits: 1,
                  }),
                )}
          </p>
          <ul>
            {remote.data.groups.map((g) => (
              <li key={`${g.role}:${g.offline}`}>
                {ptBR.roleNames[g.role]}
                {" · "}
                {g.offline ? t.offline : t.online}
                {" · "}
                {t.metricCount(g.count)}
                {" · "}
                {t.average(
                  (g.averageMs / 1000).toLocaleString("pt-BR", { maximumFractionDigits: 1 }),
                )}
              </li>
            ))}
          </ul>
          <Button onClick={() => void download()}>{t.csv}</Button>
        </>
      )}
    </section>
  );
}
export function RetentionPage() {
  const location = useLocation();
  const remote = useRemote("/api/privacy/retention", retentionPreviewSchema),
    [enabled, setEnabled] = useState<boolean>(),
    [days, setDays] = useState<string>(),
    [pending, setPending] = useState(false),
    [confirm, setConfirm] = useState(false),
    [message, setMessage] = useState(""),
    [error, setError] = useState("");
  async function action(path: string, body: unknown) {
    setError("");
    setMessage("");
    setPending(true);
    try {
      if (path.endsWith("settings")) {
        await http(path, retentionSettingsSchema, body);
        setMessage(t.saved);
      } else if (path.endsWith("run")) {
        const result = await http(
          path,
          z.strictObject({ processed: z.number(), pendingFiles: z.number() }),
          body,
        );
        setMessage(
          `${t.processed(result.processed)} ${result.pendingFiles ? t.pendingFiles(result.pendingFiles) : ""}`,
        );
        setConfirm(false);
      } else {
        const result = await http(path, z.strictObject({ pendingFiles: z.number() }), body);
        setMessage(result.pendingFiles ? t.pendingFiles(result.pendingFiles) : t.done);
      }
      remote.refresh();
    } catch (e) {
      setError(errorMessage(codeOf(e)));
    } finally {
      setPending(false);
    }
  }
  function save(e: FormEvent) {
    e.preventDefault();
    const parsed = retentionSettingsSchema.safeParse({
      enabled: enabled ?? remote.data?.settings.enabled ?? false,
      days:
        (days ?? String(remote.data?.settings.days ?? "")) === ""
          ? null
          : Number(days ?? remote.data?.settings.days),
    });
    if (!parsed.success) {
      setError(ptBR.errors.INVALID_INPUT);
      return;
    }
    void action("/api/privacy/retention/settings", parsed.data);
  }
  return (
    <section className="list-page">
      <h1>{t.retention}</h1>
      {location.state?.anonymized && <Alert tone="success">{t.erased}</Alert>}
      <p>{t.retentionHelp}</p>
      <Link to="/administracao">{t.back}</Link>
      {error && <Alert tone="error">{error}</Alert>}
      {message && <Alert tone="success">{message}</Alert>}
      {!remote.data ? (
        <LoadState error={remote.error} retry={remote.refresh} />
      ) : (
        <>
          <form onSubmit={save}>
            <TextField
              label={t.days}
              type="number"
              min={1}
              max={36500}
              step={1}
              value={days ?? String(remote.data.settings.days ?? "")}
              onChange={(e) => setDays(e.target.value)}
            />
            <label className="checkbox">
              <input
                type="checkbox"
                checked={enabled ?? remote.data.settings.enabled}
                onChange={(e) => setEnabled(e.target.checked)}
              />
              {t.enable}
            </label>
            <Button type="submit" disabled={pending}>
              {t.save}
            </Button>
          </form>
          <p role="status">{t.eligible(remote.data.eligible)}</p>
          <Button
            variant="secondary"
            disabled={pending || !remote.data.settings.enabled || !remote.data.eligible}
            onClick={() => setConfirm(true)}
          >
            {t.run}
          </Button>
          <p>{t.pendingFiles(remote.data.pendingFiles)}</p>
          <Button
            variant="secondary"
            disabled={pending || remote.data.pendingFiles === 0}
            onClick={() => void action("/api/privacy/storage-cleanup", { confirm: true })}
          >
            {t.cleanup}
          </Button>
          <ConfirmDialog
            open={confirm}
            title={t.runTitle}
            className="privacy-confirm"
            contentTabIndex={0}
            cancelDisabled={pending}
            confirmLabel={t.run}
            confirmDisabled={pending}
            onConfirm={() => void action("/api/privacy/retention/run", { confirm: true })}
            onCancel={() => {
              if (!pending) setConfirm(false);
            }}
          >
            <p>{t.runHelp}</p>
          </ConfirmDialog>
        </>
      )}
    </section>
  );
}
