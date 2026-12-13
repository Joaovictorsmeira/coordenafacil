import { schoolClassListSchema } from "@coordenafacil/shared";
import { useRemote } from "../lib/remote.ts";
import { ptBR } from "../strings/pt-BR.ts";
import { LoadState, SelectField } from "./occurrence-fields.tsx";

export function StudentClassFilter({
  value,
  onChange,
}: {
  value: string;
  onChange: (id: string) => void;
}) {
  const classes = useRemote("/api/school-classes", schoolClassListSchema);
  const t = ptBR.students;
  return (
    <>
      <SelectField label={t.classFilter} value={value} onChange={onChange}>
        <option value="">{ptBR.occurrences.allClasses}</option>
        <option value="none">{t.noClass}</option>
        {classes.data?.items.map((c) => (
          <option key={c.id} value={c.id}>
            {t.classLabel(c.name, c.year, t.shifts[c.shift])}
          </option>
        ))}
      </SelectField>
      {classes.error && <LoadState error={classes.error} retry={classes.refresh} />}
    </>
  );
}
