import { studentListSchema, studentRecordSchema } from "@coordenafacil/shared";
import { useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { LoadState } from "../components/occurrence-fields.tsx";
import { StudentForm } from "../components/student-form.tsx";
import { Button, TextField } from "../components/ui.tsx";
import { http } from "../lib/http.ts";
import { occurrenceId } from "../lib/occurrence-id.ts";
import { useRemote } from "../lib/remote.ts";
import { ptBR } from "../strings/pt-BR.ts";

const t = ptBR.students;
export function SchoolNav() {
  return (
    <nav className="actions school-nav" aria-label={t.title}>
      <Link className="text-link" to="/alunos">
        {t.list}
      </Link>
      <Link className="text-link" to="/turmas">
        {t.classes}
      </Link>
      <Link className="text-link" to="/alunos/importar">
        {t.import}
      </Link>
    </nav>
  );
}
export function StudentsPage() {
  const [page, setPage] = useState(1),
    [query, setQuery] = useState("");
  const list = useRemote(`/api/students?page=${page}`, studentListSchema);
  return (
    <section className="task-page">
      <h1>{t.title}</h1>
      <SchoolNav />
      <p>{t.help}</p>
      <Link className="button primary" to="/alunos/novo">
        {t.newStudent}
      </Link>
      <TextField label={t.search} value={query} onChange={(e) => setQuery(e.target.value)} />
      {!list.data ? (
        <LoadState error={list.error} retry={list.refresh} />
      ) : (
        <>
          {!list.data.items.length && <p>{t.empty}</p>}
          <ul className="school-list">
            {list.data.items
              .filter((s) =>
                s.fullName.toLocaleLowerCase("pt-BR").includes(query.toLocaleLowerCase("pt-BR")),
              )
              .map((s) => (
                <li key={s.id} className="task-card">
                  <Link className="text-link" to={`/alunos/${s.id}`}>
                    {s.fullName}
                  </Link>
                  <p>{s.active ? t.active : t.inactive}</p>
                </li>
              ))}
          </ul>
          <div className="actions">
            <Button
              variant="secondary"
              disabled={page === 1}
              onClick={() => {
                setPage(page - 1);
                setQuery("");
              }}
            >
              {ptBR.occurrences.previous}
            </Button>
            <span>{ptBR.occurrences.page(page)}</span>
            <Button
              variant="secondary"
              disabled={list.data.items.length < 100}
              onClick={() => {
                setPage(page + 1);
                setQuery("");
              }}
            >
              {ptBR.occurrences.more}
            </Button>
          </div>
        </>
      )}
    </section>
  );
}
export function NewStudentPage() {
  const navigate = useNavigate(),
    id = useRef(occurrenceId());
  return (
    <section className="task-page">
      <h1>{t.newStudent}</h1>
      <SchoolNav />
      <StudentForm
        create
        onSave={async (value, classId, startDate) => {
          const result = await http("/api/students", studentRecordSchema, {
            ...value,
            id: id.current,
            classId: classId || null,
            startDate,
          });
          navigate(`/alunos/${result.id}`, { replace: true });
        }}
      />
      <Link className="text-link" to="/alunos">
        {t.back}
      </Link>
    </section>
  );
}
