import {
  editOccurrenceSchema,
  type OccurrenceDetail,
  type OccurrenceOptions,
  occurrenceDetailSchema,
  occurrenceOptionsSchema,
  occurrenceSummarySchema,
  type StudentLookup,
  studentLookupSchema,
} from "@coordenafacil/shared";
import { type FormEvent, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  type ContentDraft,
  ContentFields,
  LoadState,
  SelectField,
} from "../components/occurrence-fields.tsx";
import { Alert, Button } from "../components/ui.tsx";
import { codeOf, http } from "../lib/http.ts";
import { useRemote } from "../lib/remote.ts";
import { dateInput, inputToIso } from "../lib/school-time.ts";
import { errorMessage, ptBR } from "../strings/pt-BR.ts";

const t = ptBR.occurrences;
function EditForm({
  detail,
  options,
  lookup,
}: {
  detail: OccurrenceDetail;
  options: OccurrenceOptions;
  lookup: StudentLookup;
}) {
  const item = detail.occurrence,
    navigate = useNavigate();
  const [draft, setDraft] = useState<ContentDraft>({
      studentId: item.studentId,
      typeId: item.typeId,
      description: item.description,
      occurredAt: dateInput(new Date(item.occurredAt), options.timezone),
      sigeDone: !!item.sigeRegisteredAt,
      sigeAt: item.sigeRegisteredAt
        ? dateInput(new Date(item.sigeRegisteredAt), options.timezone)
        : "",
    }),
    [error, setError] = useState(""),
    [pending, setPending] = useState(false);
  const students = lookup.students.some((student) => student.id === item.studentId)
    ? lookup.students
    : [
        ...lookup.students,
        {
          id: item.studentId,
          fullName: item.studentName,
          className: item.className,
          classId: null,
        },
      ];
  const types = options.types.some((type) => type.id === item.typeId)
    ? options.types
    : [...options.types, { id: item.typeId, name: item.typeName }];
  async function submit(event: FormEvent) {
    event.preventDefault();
    setError("");
    const occurredAt = inputToIso(draft.occurredAt, options.timezone),
      sigeAt = draft.sigeDone ? inputToIso(draft.sigeAt, options.timezone) : null;
    if (!occurredAt || (options.sigeEnabled && draft.sigeDone && !sigeAt)) {
      setError(t.invalidDate);
      return;
    }
    const parsed = editOccurrenceSchema.safeParse({
      studentId: draft.studentId,
      typeId: draft.typeId,
      description: draft.description,
      occurredAt,
      ...(options.sigeEnabled ? { sigeRegisteredAt: sigeAt } : {}),
    });
    if (!parsed.success) {
      setError(ptBR.errors.INVALID_INPUT);
      return;
    }
    setPending(true);
    try {
      await http(`/api/occurrences/${item.id}/edit`, occurrenceSummarySchema, parsed.data);
      navigate(`/ocorrencias/${item.id}`);
    } catch (reason) {
      setError(errorMessage(codeOf(reason)));
    } finally {
      setPending(false);
    }
  }
  return (
    <form className="task-card" onSubmit={submit}>
      {error && <Alert tone="error">{error}</Alert>}
      <SelectField
        label={t.student}
        value={draft.studentId}
        onChange={(studentId) => setDraft({ ...draft, studentId })}
      >
        {students.map((student) => (
          <option key={student.id} value={student.id}>
            {student.fullName}
            {" · "}
            {student.className ?? t.noClass}
          </option>
        ))}
      </SelectField>
      <ContentFields draft={draft} setDraft={setDraft} options={{ ...options, types }} />
      <div className="actions">
        <Button type="submit" disabled={pending}>
          {pending ? ptBR.saving : t.saveEdit}
        </Button>
        <Link className="button secondary" to={`/ocorrencias/${item.id}`}>
          {ptBR.cancel}
        </Link>
      </div>
    </form>
  );
}
export function EditOccurrencePage() {
  const { id } = useParams(),
    detail = useRemote(`/api/occurrences/${id}`, occurrenceDetailSchema),
    options = useRemote("/api/occurrences/options", occurrenceOptionsSchema),
    lookup = useRemote("/api/students/lookup", studentLookupSchema);
  return (
    <section className="task-page">
      <h1>{t.edit}</h1>
      <p>{t.editHelp}</p>
      {detail.data && options.data && lookup.data ? (
        <EditForm key={id} detail={detail.data} options={options.data} lookup={lookup.data} />
      ) : (
        <LoadState
          error={detail.error ?? options.error ?? lookup.error}
          retry={() => {
            detail.refresh();
            options.refresh();
            lookup.refresh();
          }}
        />
      )}
    </section>
  );
}
