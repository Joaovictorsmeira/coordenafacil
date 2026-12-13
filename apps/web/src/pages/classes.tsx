import {
  type SchoolClassInput,
  schoolClassListSchema,
  schoolClassSchema,
} from "@coordenafacil/shared";
import { type FormEvent, useState } from "react";
import { z } from "zod";
import { LoadState } from "../components/occurrence-fields.tsx";
import { ClassFields, todayAtSchool } from "../components/student-form.tsx";
import { Alert, Button, ConfirmDialog } from "../components/ui.tsx";
import { codeOf, http } from "../lib/http.ts";
import { useRemote } from "../lib/remote.ts";
import { errorMessage, ptBR } from "../strings/pt-BR.ts";
import { SchoolNav } from "./students.tsx";

const t = ptBR.students,
  empty = z.undefined();
const newClass = (): SchoolClassInput => ({
  name: "",
  year: Number(todayAtSchool().slice(0, 4)),
  shift: "morning",
});
export function ClassesPage() {
  const list = useRemote("/api/school-classes", schoolClassListSchema);
  const [editing, setEditing] = useState<string | null>(),
    [value, setValue] = useState(newClass),
    [pending, setPending] = useState(false),
    [error, setError] = useState(""),
    [message, setMessage] = useState(""),
    [deleting, setDeleting] = useState<string>();
  async function save(event: FormEvent) {
    event.preventDefault();
    setPending(true);
    setError("");
    try {
      await http(
        editing ? `/api/school-classes/${editing}/edit` : "/api/school-classes",
        schoolClassSchema,
        value,
      );
      setEditing(undefined);
      setMessage(t.classSaved);
      list.refresh();
    } catch (reason) {
      setError(errorMessage(codeOf(reason)));
    } finally {
      setPending(false);
    }
  }
  async function remove() {
    if (!deleting || pending) return;
    setPending(true);
    setError("");
    try {
      await http(`/api/school-classes/${deleting}/delete`, empty, {});
      setMessage(t.classDeleted);
      list.refresh();
    } catch (reason) {
      setError(errorMessage(codeOf(reason)));
    } finally {
      setDeleting(undefined);
      setPending(false);
    }
  }
  return (
    <section className="task-page">
      <h1>{t.classes}</h1>
      <SchoolNav />
      {error && <Alert tone="error">{error}</Alert>}
      {message && <Alert tone="success">{message}</Alert>}
      {editing === undefined ? (
        <Button
          onClick={() => {
            setValue(newClass());
            setEditing(null);
            setMessage("");
          }}
        >
          {t.newClass}
        </Button>
      ) : (
        <form onSubmit={save} className="task-card" aria-busy={pending}>
          <h2>{editing ? t.editClass : t.newClass}</h2>
          <ClassFields value={value} onChange={setValue} />
          <div className="actions">
            <Button type="submit" disabled={pending}>
              {pending ? ptBR.saving : t.save}
            </Button>
            <Button variant="secondary" onClick={() => setEditing(undefined)}>
              {ptBR.cancel}
            </Button>
          </div>
        </form>
      )}
      {!list.data ? (
        <LoadState error={list.error} retry={list.refresh} />
      ) : (
        <>
          <ul className="school-list">
            {list.data.items.map((item) => (
              <li className="task-card" key={item.id}>
                <h2>{t.classLabel(item.name, item.year, t.shifts[item.shift])}</h2>
                <div className="actions">
                  <Button
                    variant="secondary"
                    disabled={pending}
                    onClick={() => {
                      setEditing(item.id);
                      setValue({ name: item.name, year: item.year, shift: item.shift });
                      setMessage("");
                    }}
                  >
                    {t.editClass}
                  </Button>
                  <Button variant="quiet" disabled={pending} onClick={() => setDeleting(item.id)}>
                    {t.deleteClass}
                  </Button>
                </div>
              </li>
            ))}
          </ul>
          {!list.data.items.length && <p>{t.emptyClasses}</p>}
        </>
      )}
      <ConfirmDialog
        open={!!deleting}
        title={t.deleteClassTitle}
        confirmLabel={t.confirmDeleteClass}
        onConfirm={remove}
        onCancel={() => setDeleting(undefined)}
      >
        <p>{t.deleteClassHelp}</p>
      </ConfirmDialog>
    </section>
  );
}
