import type { StudentLookup, StudentSummary } from "@coordenafacil/shared";
import { type FormEvent, useLayoutEffect, useRef, useState } from "react";
import { occurrenceId } from "../lib/occurrence-id.ts";
import { ptBR } from "../strings/pt-BR.ts";
import { SelectField } from "./occurrence-fields.tsx";
import { Alert, Button, TextField } from "./ui.tsx";

const t = ptBR.students;
const normalize = (value: string) =>
  value.trim().normalize("NFD").replace(/\p{M}/gu, "").toLocaleLowerCase("pt-BR");
export function ManualStudent({
  lookup,
  onSelect,
  onCancel,
}: {
  lookup: StudentLookup;
  onSelect: (student: StudentSummary, isNew: boolean) => void;
  onCancel: () => void;
}) {
  const [name, setName] = useState(""),
    [classId, setClassId] = useState(""),
    [homonym, setHomonym] = useState(false),
    [error, setError] = useState("");
  const [id] = useState(occurrenceId);
  const form = useRef<HTMLFormElement>(null);
  useLayoutEffect(() => {
    form.current?.querySelector("input")?.focus();
  }, []);
  const matches = lookup.students.filter(
    (s) => s.classId === classId && normalize(s.fullName) === normalize(name),
  );
  function select(event: FormEvent) {
    event.preventDefault();
    const schoolClass = lookup.classes.find((c) => c.id === classId);
    if (!name.trim() || !schoolClass) {
      setError(ptBR.errors.INVALID_INPUT);
      return;
    }
    if (matches.length && !homonym) return;
    onSelect({ id, fullName: name.trim(), classId, className: schoolClass.name }, true);
  }
  return (
    <form ref={form} onSubmit={select} className="manual-student">
      <h2>{t.quick}</h2>
      <p>{t.quickHelp}</p>
      {error && <Alert tone="error">{error}</Alert>}
      <TextField
        label={t.quickName}
        value={name}
        required
        maxLength={200}
        autoComplete="off"
        onChange={(e) => {
          setName(e.target.value);
          setHomonym(false);
          setError("");
        }}
      />
      <SelectField
        label={ptBR.occurrences.class}
        value={classId}
        onChange={(value) => {
          setClassId(value);
          setHomonym(false);
          setError("");
        }}
      >
        <option value="">{ptBR.occurrences.chooseClass}</option>
        {lookup.classes.map((item) => (
          <option key={item.id} value={item.id}>
            {item.name}
          </option>
        ))}
      </SelectField>
      {!!matches.length && (
        <>
          <Alert>{t.existingMatch}</Alert>
          <fieldset className="choices">
            <legend>{t.existingMatches}</legend>
            {matches.map((item) => (
              <Button key={item.id} variant="secondary" onClick={() => onSelect(item, false)}>
                {t.existingStudentLabel(item.fullName, item.className ?? "")}
              </Button>
            ))}
          </fieldset>
          <label className="checkbox">
            <input
              type="checkbox"
              checked={homonym}
              onChange={(e) => setHomonym(e.target.checked)}
            />
            {t.otherHomonym}
          </label>
        </>
      )}
      <div className="actions">
        <Button type="submit" disabled={!name.trim() || !classId || (!!matches.length && !homonym)}>
          {t.useStudent}
        </Button>
        <Button variant="secondary" onClick={onCancel}>
          {ptBR.cancel}
        </Button>
      </div>
    </form>
  );
}
