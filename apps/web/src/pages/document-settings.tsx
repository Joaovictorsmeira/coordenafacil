import {
  documentKinds,
  type SchoolDocumentSettings,
  schoolDocumentSettingsSchema,
} from "@coordenafacil/shared";
import { type FormEvent, useState } from "react";
import { Link } from "react-router-dom";
import { LoadState } from "../components/occurrence-fields.tsx";
import { Alert, Button, TextArea, TextField } from "../components/ui.tsx";
import { codeOf, http } from "../lib/http.ts";
import { useRemote } from "../lib/remote.ts";
import { errorMessage, ptBR } from "../strings/pt-BR.ts";

const t = ptBR.documents;
function SettingsForm({ initial }: { initial: SchoolDocumentSettings }) {
  const [draft, setDraft] = useState(initial),
    [error, setError] = useState(""),
    [saved, setSaved] = useState(false),
    [busy, setBusy] = useState(false);
  async function save(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    const parsed = schoolDocumentSettingsSchema.safeParse(draft);
    if (!parsed.success) {
      setError(errorMessage("INVALID_INPUT"));
      return;
    }
    setBusy(true);
    setError("");
    setSaved(false);
    try {
      setDraft(await http("/api/documents/settings", schoolDocumentSettingsSchema, parsed.data));
      setSaved(true);
    } catch (reason) {
      setError(errorMessage(codeOf(reason)));
    } finally {
      setBusy(false);
    }
  }
  async function logo(file?: File) {
    setError("");
    setSaved(false);
    if (!file) return;
    if (file.type !== "image/png" || file.size > 128000) {
      setError(errorMessage("INVALID_INPUT"));
      return;
    }
    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      const base64 = btoa(Array.from(bytes, (value) => String.fromCharCode(value)).join(""));
      setDraft((value) => ({ ...value, logoBase64: base64 }));
    } catch {
      setError(errorMessage("INVALID_INPUT"));
    }
  }
  return (
    <form onSubmit={(event) => void save(event)}>
      {error && <Alert tone="error">{error}</Alert>}
      {saved && <Alert tone="success">{t.settingsSaved}</Alert>}
      <fieldset disabled={busy}>
        <TextField
          label={t.schoolName}
          required
          maxLength={200}
          value={draft.name}
          onChange={(e) => setDraft({ ...draft, name: e.target.value })}
        />
        <TextField
          label={t.city}
          required
          maxLength={100}
          value={draft.city}
          onChange={(e) => setDraft({ ...draft, city: e.target.value })}
        />
        <TextField
          label={t.directionName}
          required
          maxLength={200}
          value={draft.directionName}
          onChange={(e) => setDraft({ ...draft, directionName: e.target.value })}
        />
        <TextArea
          label={t.header}
          maxLength={500}
          value={draft.header}
          onChange={(e) => setDraft({ ...draft, header: e.target.value })}
        />
        <TextField
          label={t.logo}
          type="file"
          accept="image/png"
          onChange={(e) => void logo(e.target.files?.[0])}
        />
        {(draft.logoBase64 || draft.logo) && (
          <Button
            variant="secondary"
            onClick={() => setDraft({ ...draft, logoBase64: null, logo: null })}
          >
            {t.removeLogo}
          </Button>
        )}
        <details className="task-card">
          <summary>{t.templates}</summary>
          <p>{t.templateHelp}</p>
          {documentKinds.map((kind) => (
            <TextArea
              key={kind}
              label={t.kinds[kind]}
              maxLength={6000}
              rows={8}
              value={draft.templates[kind]}
              onChange={(e) =>
                setDraft({ ...draft, templates: { ...draft.templates, [kind]: e.target.value } })
              }
            />
          ))}
        </details>
        <Button type="submit">{busy ? ptBR.saving : t.saveSettings}</Button>
      </fieldset>
    </form>
  );
}
export function DocumentSettingsPage() {
  const remote = useRemote("/api/documents/settings", schoolDocumentSettingsSchema);
  return (
    <section className="form-page">
      <h1>{t.settings}</h1>
      <Link className="text-link" to="/documentos">
        {t.back}
      </Link>
      {remote.data ? (
        <SettingsForm initial={remote.data} />
      ) : (
        <LoadState error={remote.error} retry={remote.refresh} />
      )}
    </section>
  );
}
