import {
  type SchoolClassInput,
  type StudentInput,
  schoolClassListSchema,
} from "@coordenafacil/shared";
import { type FormEvent, useState } from "react";
import { codeOf } from "../lib/http.ts";
import { useRemote } from "../lib/remote.ts";
import { schoolDay } from "../lib/school-time.ts";
import { errorMessage, ptBR } from "../strings/pt-BR.ts";
import { SelectField } from "./occurrence-fields.tsx";
import { Alert, Button, TextField } from "./ui.tsx";

const t = ptBR.students;
export const todayAtSchool = () => schoolDay(new Date(), "America/Sao_Paulo");
export const emptyStudent: StudentInput = {
  fullName: "",
  registrationNumber: null,
  birthDate: null,
  guardianName: null,
  guardianPhone: null,
};
export function ClassSelect({
  value,
  onChange,
  optional = true,
}: {
  value: string;
  onChange: (id: string) => void;
  optional?: boolean;
}) {
  const classes = useRemote("/api/school-classes", schoolClassListSchema);
  return (
    <>
      {classes.error && <Alert tone="error">{errorMessage(classes.error)}</Alert>}
      <SelectField label={ptBR.occurrences.class} value={value} onChange={onChange}>
        <option value="">{optional ? t.noClass : ptBR.occurrences.chooseClass}</option>
        {classes.data?.items.map((c) => (
          <option key={c.id} value={c.id}>
            {t.classLabel(c.name, c.year, t.shifts[c.shift])}
          </option>
        ))}
      </SelectField>
      {classes.error && (
        <Button variant="quiet" onClick={classes.refresh}>
          {ptBR.retry}
        </Button>
      )}
    </>
  );
}
export function ClassFields({
  value,
  onChange,
}: {
  value: SchoolClassInput;
  onChange: (value: SchoolClassInput) => void;
}) {
  return (
    <>
      <TextField
        label={t.className}
        value={value.name}
        maxLength={80}
        required
        onChange={(e) => onChange({ ...value, name: e.target.value })}
      />
      <TextField
        label={t.year}
        type="number"
        min={2000}
        max={2200}
        value={value.year}
        required
        onChange={(e) => onChange({ ...value, year: Number(e.target.value) })}
      />
      <SelectField
        label={t.shift}
        value={value.shift}
        onChange={(shift) => onChange({ ...value, shift: shift as SchoolClassInput["shift"] })}
      >
        {Object.entries(t.shifts).map(([key, label]) => (
          <option key={key} value={key}>
            {label}
          </option>
        ))}
      </SelectField>
    </>
  );
}
export function StudentForm({
  initial = emptyStudent,
  create = false,
  onSave,
}: {
  initial?: StudentInput;
  create?: boolean;
  onSave: (value: StudentInput, classId: string, date: string) => Promise<void>;
}) {
  const [value, setValue] = useState<StudentInput>({
      fullName: initial.fullName,
      registrationNumber: initial.registrationNumber,
      birthDate: initial.birthDate,
      guardianName: initial.guardianName,
      guardianPhone: initial.guardianPhone,
    }),
    [classId, setClassId] = useState(""),
    [startDate, setStartDate] = useState(todayAtSchool),
    [pending, setPending] = useState(false),
    [error, setError] = useState("");
  async function submit(event: FormEvent) {
    event.preventDefault();
    setPending(true);
    setError("");
    try {
      await onSave(value, classId, startDate);
    } catch (reason) {
      setError(errorMessage(codeOf(reason)));
    } finally {
      setPending(false);
    }
  }
  return (
    <form onSubmit={submit} aria-busy={pending}>
      {error && <Alert tone="error">{error}</Alert>}
      <TextField
        label={t.fullName}
        value={value.fullName}
        maxLength={200}
        required
        autoComplete="off"
        onChange={(e) => setValue({ ...value, fullName: e.target.value })}
      />
      {create && (
        <>
          <ClassSelect value={classId} onChange={setClassId} />
          {classId && (
            <TextField
              label={t.startDate}
              type="date"
              value={startDate}
              required
              onChange={(e) => setStartDate(e.target.value)}
            />
          )}
        </>
      )}
      <TextField
        label={t.registration}
        value={value.registrationNumber ?? ""}
        maxLength={50}
        autoComplete="off"
        onChange={(e) => setValue({ ...value, registrationNumber: e.target.value || null })}
      />
      <details>
        <summary>{t.optional}</summary>
        <TextField
          label={t.birthDate}
          type="date"
          value={value.birthDate ?? ""}
          onChange={(e) => setValue({ ...value, birthDate: e.target.value || null })}
        />
        <TextField
          label={t.guardian}
          value={value.guardianName ?? ""}
          maxLength={200}
          autoComplete="off"
          onChange={(e) => setValue({ ...value, guardianName: e.target.value || null })}
        />
        <TextField
          label={t.phone}
          type="tel"
          value={value.guardianPhone ?? ""}
          maxLength={30}
          autoComplete="off"
          onChange={(e) => setValue({ ...value, guardianPhone: e.target.value || null })}
        />
      </details>
      <Button type="submit" disabled={pending}>
        {pending ? ptBR.saving : t.save}
      </Button>
    </form>
  );
}
