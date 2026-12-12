import { assistantOptionsSchema, assistantTextSchema } from "@coordenafacil/shared";
import { useEffect, useId, useRef, useState } from "react";
import { Alert, Button, ConfirmDialog, TextArea } from "../../components/ui.tsx";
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
  const descriptionId = useId();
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
  function dismissSuggestion() {
    setSuggestion(undefined);
    requestAnimationFrame(() => document.getElementById(descriptionId)?.focus());
  }
  const available = !!options.data?.available;
  const unsupported = !microphoneSupported();
  return (
    <section className="occurrence-description" aria-label={t.title}>
      <TextArea
        id={descriptionId}
        label={ptBR.occurrences.description}
        value={value}
        maxLength={5000}
        onChange={(event) => onChange(event.target.value)}
        labelAction={
          available && !unsupported ? (
            <Button
              className={`button ${dictation.state === "recording" ? "primary" : "secondary"} voice-button`}
              disabled={
                disabled ||
                improving ||
                dictation.state === "asking" ||
                dictation.state === "transcribing"
              }
              onClick={() => {
                setNotice("");
                setError("");
                if (dictation.state === "recording") void dictation.stop();
                else void dictation.start();
              }}
            >
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                aria-hidden="true"
                focusable="false"
              >
                {dictation.state === "recording" ? (
                  <rect x="6" y="6" width="12" height="12" rx="2" fill="currentColor" />
                ) : (
                  <>
                    <rect x="9" y="2" width="6" height="12" rx="3" />
                    <path d="M5 10v2a7 7 0 0 0 14 0v-2M12 19v3M8 22h8" />
                  </>
                )}
              </svg>
              {dictation.state === "recording" ? t.stop : t.start}
            </Button>
          ) : undefined
        }
      />
      <div className="description-tools">
        <p className="field-hint">
          {available ? t.externalNotice : ptBR.occurrences.descriptionHelp}
        </p>
        {available && value.trim().length >= 3 && dictation.state === "idle" && !improving && (
          <Button variant="quiet" disabled={disabled} onClick={() => void improve()}>
            {t.improve}
          </Button>
        )}
      </div>
      {available && unsupported && <p className="field-hint">{t.unsupported}</p>}
      {available && !offline.online && <Alert>{t.offline}</Alert>}
      {dictation.state !== "idle" && (
        <div className="description-progress">
          <p role="status">
            {dictation.state === "asking"
              ? t.asking
              : dictation.state === "recording"
                ? t.recording(dictation.seconds)
                : t.transcribing}
          </p>
          <Button variant="quiet" onClick={dictation.cancel}>
            {t.cancel}
          </Button>
        </div>
      )}
      {improving && (
        <div className="description-progress">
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
        </div>
      )}
      {dictation.error && <Alert tone="error">{errorMessage(dictation.error)}</Alert>}
      {error && <Alert tone="error">{error}</Alert>}
      {notice && (
        <p className="field-hint" role="status">
          {notice}
        </p>
      )}
      <ConfirmDialog
        open={!!suggestion}
        title={t.reviewTitle}
        className="assistant-review"
        confirmLabel={t.apply}
        cancelLabel={t.keepOriginal}
        confirmDisabled={
          disabled ||
          busy ||
          !suggestion?.text.trim() ||
          suggestion.text.trim().length > 5000 ||
          suggestion.source !== value
        }
        onConfirm={() => {
          if (!suggestion) return;
          onChange(suggestion.text);
          dismissSuggestion();
          setNotice(t.applied);
        }}
        onCancel={dismissSuggestion}
      >
        {suggestion && (
          <>
            <TextArea
              label={t.suggestion}
              value={suggestion.text}
              maxLength={5000}
              onChange={(e) => setSuggestion({ ...suggestion, text: e.target.value })}
            />
            <p className="field-hint">{t.checkFacts}</p>
            {suggestion.source !== value && <Alert>{t.sourceChanged}</Alert>}
          </>
        )}
      </ConfirmDialog>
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
