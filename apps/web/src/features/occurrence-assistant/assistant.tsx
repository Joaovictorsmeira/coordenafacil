import { assistantOptionsSchema, assistantTextSchema } from "@coordenafacil/shared";
import { useEffect, useRef, useState } from "react";
import { Alert, Button, TextArea } from "../../components/ui.tsx";
import { codeOf, http } from "../../lib/http.ts";
import { useRemote } from "../../lib/remote.ts";
import { useSession } from "../../lib/session.tsx";
import { useOffline } from "../../offline/use-offline.ts";
import { errorMessage, ptBR } from "../../strings/pt-BR.ts";
import { microphoneSupported, useDictation } from "./use-dictation.ts";

const t = ptBR.occurrenceAssistant;
export function OccurrenceAssistant({
  value,
  onChange,
  onBusy,
}: {
  value: string;
  onChange: (text: string) => void;
  onBusy: (busy: boolean) => void;
}) {
  const options = useRemote("/api/occurrence-assistant/options", assistantOptionsSchema);
  const { session, expired } = useSession();
  const offline = useOffline();
  const disabled = expired || !session || !offline.online || !options.data?.available;
  const latest = useRef(value);
  latest.current = value;
  const [error, setError] = useState(""),
    [notice, setNotice] = useState("");
  const [suggestion, setSuggestion] = useState<{ source: string; text: string }>();
  const [improving, setImproving] = useState(false);
  const request = useRef<AbortController | undefined>(undefined);
  const dictation = useDictation((text) => {
    const combined = [latest.current.trim(), text.trim()].filter(Boolean).join("\n");
    if (combined.length <= 5000) {
      onChange(combined);
      setNotice(t.reviewVoice);
    } else {
      setError(t.tooLong);
      setSuggestion({ source: latest.current, text: combined });
    }
  }, disabled || improving);
  const busy = improving || dictation.state !== "idle";
  useEffect(() => {
    onBusy(busy);
    return () => onBusy(false);
  }, [busy, onBusy]);
  useEffect(() => {
    if (disabled) {
      request.current?.abort();
      setImproving(false);
      setSuggestion(undefined);
    }
    return () => {
      request.current?.abort();
    };
  }, [disabled]);
  async function improve() {
    if (disabled || busy || value.trim().length < 3) return;
    dictation.cancel();
    setError("");
    setNotice("");
    setSuggestion(undefined);
    const source = value;
    const controller = new AbortController();
    request.current = controller;
    setImproving(true);
    try {
      const result = await http(
        "/api/occurrence-assistant/improve",
        assistantTextSchema,
        { text: source, externalProcessing: true },
        AbortSignal.any([controller.signal, AbortSignal.timeout(30000)]),
      );
      if (!controller.signal.aborted) setSuggestion({ source, text: result.text });
    } catch (reason) {
      if (!controller.signal.aborted) setError(errorMessage(codeOf(reason)));
    } finally {
      if (request.current === controller) {
        request.current = undefined;
        setImproving(false);
      }
    }
  }
  if (!options.data?.available) return null;
  const unsupported = !microphoneSupported();
  return (
    <section className="assistant-panel" aria-label={t.title}>
      <h2>{t.title}</h2>
      <p className="field-hint">{t.externalNotice}</p>
      {!offline.online && <Alert>{t.offline}</Alert>}
      {unsupported ? (
        <p className="field-hint">{t.unsupported}</p>
      ) : (
        <div className="actions">
          {dictation.state === "idle" ? (
            <Button
              variant="secondary"
              disabled={disabled || improving}
              onClick={() => {
                setNotice("");
                setError("");
                void dictation.start();
              }}
            >
              {t.start}
            </Button>
          ) : (
            <>
              <p role="status">
                {dictation.state === "asking"
                  ? t.asking
                  : dictation.state === "recording"
                    ? t.recording(dictation.seconds)
                    : t.transcribing}
              </p>
              {dictation.state === "recording" && (
                <Button onClick={() => void dictation.stop()}>{t.stop}</Button>
              )}
              <Button variant="quiet" onClick={dictation.cancel}>
                {t.cancel}
              </Button>
            </>
          )}
        </div>
      )}
      <div className="actions">
        <Button
          variant="secondary"
          disabled={disabled || busy || value.trim().length < 3}
          onClick={() => void improve()}
        >
          {t.improve}
        </Button>
        {improving && (
          <>
            <p role="status">{t.improving}</p>
            <Button
              variant="quiet"
              onClick={() => {
                request.current?.abort();
                setImproving(false);
              }}
            >
              {t.cancel}
            </Button>
          </>
        )}
      </div>
      {dictation.error && <Alert tone="error">{errorMessage(dictation.error)}</Alert>}
      {error && <Alert tone="error">{error}</Alert>}
      {notice && <Alert tone="success">{notice}</Alert>}
      {suggestion && (
        <div>
          <TextArea
            label={t.suggestion}
            value={suggestion.text}
            maxLength={5000}
            onChange={(e) => setSuggestion({ ...suggestion, text: e.target.value })}
          />
          <p className="field-hint">{t.checkFacts}</p>
          {suggestion.source !== value && <Alert>{t.sourceChanged}</Alert>}
          <div className="actions">
            <Button
              disabled={
                disabled ||
                busy ||
                !suggestion.text.trim() ||
                suggestion.text.trim().length > 5000 ||
                suggestion.source !== value
              }
              onClick={() => {
                onChange(suggestion.text);
                setSuggestion(undefined);
                setNotice(t.applied);
              }}
            >
              {t.apply}
            </Button>
            <Button variant="quiet" onClick={() => setSuggestion(undefined)}>
              {t.keepOriginal}
            </Button>
          </div>
        </div>
      )}
    </section>
  );
}
export function OccurrenceAssistantSettings() {
  const options = useRemote("/api/occurrence-assistant/options", assistantOptionsSchema);
  const [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  async function toggle() {
    if (!options.data || busy) return;
    setBusy(true);
    setError("");
    try {
      await http("/api/occurrence-assistant/settings", assistantOptionsSchema, {
        enabled: !options.data.enabled,
      });
      options.refresh();
    } catch (reason) {
      setError(errorMessage(codeOf(reason)));
    } finally {
      setBusy(false);
    }
  }
  if (!options.data) return null;
  return (
    <section className="task-card" aria-label={t.title}>
      <h2>{t.title}</h2>
      <p>{t.settingsHelp}</p>
      {!options.data.configured && <Alert>{t.notConfigured}</Alert>}
      {error && <Alert tone="error">{error}</Alert>}
      <label className="check-field">
        <input
          type="checkbox"
          checked={options.data.enabled}
          disabled={busy || (!options.data.configured && !options.data.enabled)}
          onChange={() => void toggle()}
        />
        {t.enable}
      </label>
    </section>
  );
}
