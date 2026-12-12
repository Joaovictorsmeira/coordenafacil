import {
  certificateFiltersSchema,
  certificateListSchema,
  certificateOptionsSchema,
  certificateRecordSchema,
  certificateSettingsSchema,
  type StudentSummary,
  studentLookupSchema,
} from "@coordenafacil/shared";
import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import { z } from "zod";
import { LoadState, SelectField } from "../components/occurrence-fields.tsx";
import { StudentSearch } from "../components/student-search.tsx";
import { Alert, Button, ConfirmDialog, TextField } from "../components/ui.tsx";
import { codeOf, downloadPrivateFile, http } from "../lib/http.ts";
import { useRemote } from "../lib/remote.ts";
import { formatDay, formatMoment } from "../lib/school-time.ts";
import { useSession } from "../lib/session.tsx";
import { errorMessage, ptBR } from "../strings/pt-BR.ts";

const t = ptBR.certificates;
function AttachmentSettings({ enabled, refresh }: { enabled: boolean; refresh: () => void }) {
  const [checked, setChecked] = useState(enabled),
    [busy, setBusy] = useState(false),
    [message, setMessage] = useState(""),
    [error, setError] = useState("");
  async function save() {
    if (busy) return;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await http("/api/certificates/settings", certificateSettingsSchema, {
        attachmentEnabled: checked,
      });
      setMessage(t.settingsSaved);
      refresh();
    } catch (reason) {
      setError(errorMessage(codeOf(reason)));
    } finally {
      setBusy(false);
    }
  }
  return (
    <details className="task-card">
      <summary>{t.settings}</summary>
      <p>{t.settingsHelp}</p>
      {error && <Alert tone="error">{error}</Alert>}
      {message && <Alert tone="success">{message}</Alert>}
      <label className="checkbox">
        <input
          type="checkbox"
          checked={checked}
          disabled={busy}
          onChange={(e) => setChecked(e.target.checked)}
        />
        {t.enable}
      </label>
      <Button variant="secondary" disabled={busy} onClick={() => void save()}>
        {busy ? ptBR.saving : t.saveSettings}
      </Button>
    </details>
  );
}
export function CertificatesPage() {
  const { session } = useSession(),
    options = useRemote("/api/certificates/options", certificateOptionsSchema),
    lookup = useRemote("/api/students/lookup", studentLookupSchema);
  const [student, setStudent] = useState<StudentSummary>(),
    [classId, setClassId] = useState(""),
    [from, setFrom] = useState(""),
    [to, setTo] = useState(""),
    [page, setPage] = useState(1),
    [retry, setRetry] = useState(0);
  const key = JSON.stringify({
    page,
    ...(student ? { studentId: student.id } : {}),
    ...(classId ? { classId } : {}),
    ...(from ? { from } : {}),
    ...(to ? { to } : {}),
  });
  const [result, setResult] = useState<{
    key: string;
    attempt: number;
    data?: z.infer<typeof certificateListSchema>;
    error?: string;
  }>();
  useEffect(() => {
    const controller = new AbortController(),
      input = certificateFiltersSchema.safeParse(JSON.parse(key));
    if (!input.success) {
      setResult({ key, attempt: retry, error: "INVALID_INPUT" });
      return;
    }
    setResult(undefined);
    http("/api/certificates/list", certificateListSchema, input.data, controller.signal)
      .then((data) => {
        if (!controller.signal.aborted) setResult({ key, attempt: retry, data });
      })
      .catch((reason) => {
        if (!controller.signal.aborted) setResult({ key, attempt: retry, error: codeOf(reason) });
      });
    return () => controller.abort();
  }, [key, retry]);
  const list = result?.key === key && result.attempt === retry ? result.data : undefined;
  return (
    <section>
      <h1>{t.title}</h1>
      <Link className="button primary" to="/atestados/novo">
        {t.new}
      </Link>
      {session?.user.role === "direction" && options.data && (
        <AttachmentSettings enabled={options.data.attachmentEnabled} refresh={options.refresh} />
      )}
      <details className="task-card">
        <summary>{t.filter}</summary>
        {student ? (
          <>
            <p>
              {student.fullName} · {student.className}
            </p>
            <Button
              variant="secondary"
              onClick={() => {
                setStudent(undefined);
                setPage(1);
              }}
            >
              {t.clearStudent}
            </Button>
          </>
        ) : (
          <StudentSearch
            selectedId={undefined}
            onSelect={(value) => {
              setStudent(value);
              setPage(1);
            }}
          />
        )}
        {lookup.data ? (
          <SelectField
            label={t.classFilter}
            value={classId}
            onChange={(value) => {
              setClassId(value);
              setPage(1);
            }}
          >
            <option value="">{t.allClasses}</option>
            {lookup.data.classes.map((schoolClass) => (
              <option key={schoolClass.id} value={schoolClass.id}>
                {schoolClass.name}
              </option>
            ))}
          </SelectField>
        ) : (
          <LoadState error={lookup.error} retry={lookup.refresh} />
        )}
        <TextField
          label={t.from}
          type="date"
          value={from}
          onChange={(e) => {
            setFrom(e.target.value);
            setPage(1);
          }}
        />
        <TextField
          label={t.to}
          type="date"
          value={to}
          onChange={(e) => {
            setTo(e.target.value);
            setPage(1);
          }}
        />
        <p>{t.filterHelp}</p>
        <Button
          variant="secondary"
          onClick={() => {
            setStudent(undefined);
            setClassId("");
            setFrom("");
            setTo("");
            setPage(1);
          }}
        >
          {t.clearFilters}
        </Button>
      </details>
      <h2>{t.list}</h2>
      {list ? (
        <>
          {!list.items.length && <p>{t.empty}</p>}
          <ul className="certificate-list">
            {list.items.map((item) => (
              <li className="task-card" key={item.id}>
                <h3>{item.studentName}</h3>
                <p>{item.className}</p>
                <p>{t.periodLabel(formatDay(item.startDate), formatDay(item.endDate))}</p>
                <p>{item.hasFile ? t.hasFile : t.noFile}</p>
                <Link className="button secondary" to={`/atestados/${item.id}`}>
                  {t.open}
                </Link>
              </li>
            ))}
          </ul>
          <nav className="actions" aria-label={ptBR.students.pagination}>
            <Button
              variant="secondary"
              disabled={list.page <= 1}
              onClick={() => setPage(list.page - 1)}
            >
              {ptBR.occurrences.previous}
            </Button>
            <p>{t.pages(list.page, list.pages)}</p>
            <Button
              variant="secondary"
              disabled={list.page >= list.pages}
              onClick={() => setPage(list.page + 1)}
            >
              {ptBR.occurrences.more}
            </Button>
          </nav>
        </>
      ) : (
        <LoadState
          error={result?.key === key ? result.error : undefined}
          retry={() => setRetry(retry + 1)}
        />
      )}
    </section>
  );
}
export function CertificateDetailPage() {
  const { id } = useParams(),
    navigate = useNavigate(),
    location = useLocation(),
    remote = useRemote(`/api/certificates/${id}`, certificateRecordSchema),
    options = useRemote("/api/certificates/options", certificateOptionsSchema);
  const [busy, setBusy] = useState(false),
    [confirm, setConfirm] = useState(false),
    [error, setError] = useState("");
  async function remove() {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      await http(`/api/certificates/${id}/delete`, z.undefined(), {});
      navigate("/atestados", { replace: true });
    } catch (reason) {
      setError(errorMessage(codeOf(reason)));
    } finally {
      setBusy(false);
    }
  }
  async function download() {
    if (busy || !id) return;
    setBusy(true);
    setError("");
    try {
      await downloadPrivateFile(`/api/certificates/${id}/file`, `anexo-${id}`);
    } catch (reason) {
      setError(errorMessage(codeOf(reason)));
    } finally {
      setBusy(false);
    }
  }
  const item = remote.data;
  return (
    <section>
      <h1>{t.detail}</h1>
      <Link className="button secondary" to="/atestados">
        {t.list}
      </Link>
      {location.state?.certificateSaved && <Alert tone="success">{t.saved}</Alert>}
      {error && <Alert tone="error">{error}</Alert>}
      {item && options.data ? (
        <>
          <dl className="task-card">
            <dt>{t.student}</dt>
            <dd>
              {item.studentName} · {item.className}
            </dd>
            <dt>{t.period}</dt>
            <dd>{t.periodLabel(formatDay(item.startDate), formatDay(item.endDate))}</dd>
            {item.notes && (
              <>
                <dt>{t.notes}</dt>
                <dd>{item.notes}</dd>
              </>
            )}
            <dt>{t.author}</dt>
            <dd>{item.registeredName}</dd>
            <dt>{t.created}</dt>
            <dd>{formatMoment(item.createdAt, options.data.timezone)}</dd>
            <dt>{t.photo}</dt>
            <dd>{item.hasFile ? t.hasFile : t.noFile}</dd>
          </dl>
          <div className="actions">
            {item.hasFile && (
              <Button disabled={busy} onClick={() => void download()}>
                {t.download}
              </Button>
            )}
            <Button variant="secondary" disabled={busy} onClick={() => setConfirm(true)}>
              {t.delete}
            </Button>
          </div>
        </>
      ) : (
        <LoadState
          error={remote.error ?? options.error}
          retry={() => {
            remote.refresh();
            options.refresh();
          }}
        />
      )}
      <ConfirmDialog
        open={confirm}
        title={t.deleteTitle}
        confirmLabel={t.delete}
        onCancel={() => {
          if (!busy) setConfirm(false);
        }}
        onConfirm={() => void remove()}
      >
        <p>{t.deleteHelp}</p>
      </ConfirmDialog>
    </section>
  );
}
