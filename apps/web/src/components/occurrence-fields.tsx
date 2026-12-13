import type { OccurrenceOptions, OccurrenceSummary } from "@coordenafacil/shared";
import { type ReactNode, useId } from "react";
import { Link } from "react-router-dom";
import { dateInput, formatDay, formatMoment, returnDay, schoolDay } from "../lib/school-time.ts";
import { errorMessage, ptBR } from "../strings/pt-BR.ts";
import { Alert, Button, ChoiceButtons, TextArea, TextField } from "./ui.tsx";

const t = ptBR.occurrences;
export function SelectField({
  label,
  value,
  onChange,
  children,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  children: ReactNode;
}) {
  const id = useId();
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <select id={id} value={value} onChange={(e) => onChange(e.target.value)}>
        {children}
      </select>
    </div>
  );
}
export function LoadState({ error, retry }: { error?: string | undefined; retry: () => void }) {
  return error ? (
    <>
      <Alert tone="error">{errorMessage(error)}</Alert>
      <Button variant="secondary" onClick={retry}>
        {ptBR.retry}
      </Button>
    </>
  ) : (
    <p role="status">{t.loading}</p>
  );
}
export type ContentDraft = {
  studentId: string;
  typeId: string;
  description: string;
  occurredAt: string;
  sigeDone: boolean;
  sigeAt: string;
};
export function ContentFields({
  draft,
  setDraft,
  options,
}: {
  draft: ContentDraft;
  setDraft: (draft: ContentDraft) => void;
  options: OccurrenceOptions;
}) {
  return (
    <>
      <ChoiceButtons
        legend={t.type}
        options={options.types.map((type) => ({ value: type.id, label: type.name }))}
        value={draft.typeId}
        onChange={(typeId) => setDraft({ ...draft, typeId })}
      />
      <TextArea
        label={t.description}
        value={draft.description}
        maxLength={5000}
        onChange={(e) => setDraft({ ...draft, description: e.target.value })}
      />
      <p className="field-hint">{t.descriptionHelp}</p>
      <TextField
        label={t.when}
        type="datetime-local"
        required
        value={draft.occurredAt}
        onChange={(e) => setDraft({ ...draft, occurredAt: e.target.value })}
      />
      <p className="field-hint">{t.schoolZone(options.timezone)}</p>
      {options.sigeEnabled && (
        <fieldset className="sige-fields">
          <label className="checkbox">
            <input
              type="checkbox"
              checked={draft.sigeDone}
              onChange={(e) =>
                setDraft({
                  ...draft,
                  sigeDone: e.target.checked,
                  sigeAt: draft.sigeAt || dateInput(new Date(), options.timezone),
                })
              }
            />
            {t.sigeDone}
          </label>
          {draft.sigeDone && (
            <TextField
              label={t.sigeDate}
              type="datetime-local"
              required
              value={draft.sigeAt}
              onChange={(e) => setDraft({ ...draft, sigeAt: e.target.value })}
            />
          )}
        </fieldset>
      )}
    </>
  );
}
export function ReturnField({
  value,
  onChange,
  timezone,
}: {
  value: string;
  onChange: (value: string) => void;
  timezone: string;
}) {
  return (
    <div className="return-field">
      <TextField
        label={t.returnDate}
        type="date"
        hint={t.returnHelp}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
      <div className="actions">
        {[
          { days: 1, label: t.tomorrow },
          { days: 3, label: t.threeDays },
          { days: 7, label: t.oneWeek },
        ].map((item) => (
          <Button
            key={item.days}
            variant="secondary"
            onClick={() => onChange(returnDay(new Date(), item.days, timezone))}
          >
            {item.label}
          </Button>
        ))}
        {value && (
          <Button variant="quiet" onClick={() => onChange("")}>
            {t.clearReturn}
          </Button>
        )}
      </div>
    </div>
  );
}
export function Summary({
  item,
  timezone,
  sigeEnabled,
}: {
  item: OccurrenceSummary;
  timezone: string;
  sigeEnabled: boolean;
}) {
  return (
    <dl className="summary">
      <dt>{t.student}</dt>
      <dd>{item.studentName}</dd>
      <dt>{t.class}</dt>
      <dd>{item.className ?? t.noClass}</dd>
      <dt>{t.type}</dt>
      <dd>{item.typeName}</dd>
      <dt>{t.when}</dt>
      <dd>{formatMoment(item.occurredAt, timezone)}</dd>
      <dt>{t.author}</dt>
      <dd>{item.authorName}</dd>
      <dt>{t.statusLabel}</dt>
      <dd>{t.state[item.status]}</dd>
      <dt>{t.description}</dt>
      <dd className="prose">{item.description || t.noDescription}</dd>
      {sigeEnabled && item.sigeRegisteredAt && (
        <>
          <dt>{t.sigeDate}</dt>
          <dd>{formatMoment(item.sigeRegisteredAt, timezone)}</dd>
        </>
      )}
    </dl>
  );
}
export function ReturnLabel({ date, timezone }: { date: string | null; timezone: string }) {
  if (!date) return <span>{t.noReturn}</span>;
  const today = schoolDay(new Date(), timezone);
  return (
    <span className={date <= today ? "due-label" : ""}>
      {date < today ? t.overdue : date === today ? t.today : t.future}
      {" · "}
      {formatDay(date)}
    </span>
  );
}
export function OccurrenceCard({ item, timezone }: { item: OccurrenceSummary; timezone: string }) {
  return (
    <li className="occurrence-card">
      <span className="badge">{t.state[item.status]}</span>
      {item.reviewFlag === "possible_duplicate" && (
        <span className="badge">{ptBR.duplicates.badge}</span>
      )}
      <h2>
        <Link to={`/ocorrencias/${item.id}`}>
          {item.studentName}
          {" — "}
          {item.typeName}
        </Link>
      </h2>
      <p>
        {item.className ?? t.noClass}
        {" · "}
        {formatMoment(item.occurredAt, timezone)}
      </p>
      <p>
        {t.author}
        {" · "}
        {item.authorName}
      </p>
      <p>
        {t.assignee}
        {" · "}
        {item.assignedName ?? t.unassigned}
      </p>
      <ReturnLabel date={item.followUpDueDate} timezone={timezone} />
      <Link className="button primary record-action" to={`/ocorrencias/${item.id}`}>
        {t.view}
      </Link>
    </li>
  );
}
