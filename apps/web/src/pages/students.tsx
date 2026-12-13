import {
  type StudentListFilters,
  studentListFiltersSchema,
  studentListSchema,
  studentRecordSchema,
} from "@coordenafacil/shared";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Link, NavLink, useNavigate } from "react-router-dom";
import { LoadState, SelectField } from "../components/occurrence-fields.tsx";
import { StudentClassFilter } from "../components/student-class-filter.tsx";
import { StudentForm } from "../components/student-form.tsx";
import { Button, TextField } from "../components/ui.tsx";
import { codeOf, http } from "../lib/http.ts";
import { occurrenceId } from "../lib/occurrence-id.ts";
import { useStudentFilters } from "../lib/student-filters.tsx";
import { ptBR } from "../strings/pt-BR.ts";

const t = ptBR.students;
export function SchoolNav() {
  return (
    <nav className="actions school-nav" aria-label={t.title}>
      <NavLink className="button secondary" end to="/alunos">
        {t.list}
      </NavLink>
      <NavLink className="button secondary" to="/turmas">
        {t.classes}
      </NavLink>
      <NavLink className="button secondary" to="/alunos/importar">
        {t.import}
      </NavLink>
    </nav>
  );
}
export function StudentsPage() {
  const { filters, setFilters } = useStudentFilters();
  const [version, setVersion] = useState(0);
  const [result, setResult] = useState<{
    key: string;
    data?: ReturnType<typeof studentListSchema.parse>;
    error?: string;
  }>();
  const key = JSON.stringify([filters, version]);
  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(
      () => {
        http("/api/students/list", studentListSchema, filters, controller.signal)
          .then((data) => {
            if (!controller.signal.aborted) setResult({ key, data });
          })
          .catch((error) => {
            if (!controller.signal.aborted) setResult({ key, error: codeOf(error) });
          });
      },
      filters.q ? 300 : 0,
    );
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [filters, key]);
  const data = result?.key === key ? result.data : undefined;
  const error = result?.key === key ? result.error : undefined;
  const resultsHeading = useRef<HTMLHeadingElement>(null);
  const focusResults = useRef(false);
  useLayoutEffect(() => {
    if (data && focusResults.current) {
      resultsHeading.current?.focus();
      focusResults.current = false;
    }
  }, [data]);
  function change(fields: Partial<StudentListFilters>) {
    focusResults.current = false;
    setFilters((current) => ({ ...current, ...fields, page: 1 }));
  }
  function page(number: number) {
    focusResults.current = true;
    setFilters((current) => ({ ...current, page: number }));
  }
  const pager = data && (
    <nav className="actions pagination" aria-label={t.pagination}>
      <Button variant="secondary" disabled={data.page === 1} onClick={() => page(data.page - 1)}>
        {ptBR.occurrences.previous}
      </Button>
      <span>{t.pageOf(data.page, data.totalPages)}</span>
      <Button
        variant="secondary"
        disabled={data.page >= data.totalPages}
        onClick={() => page(data.page + 1)}
      >
        {ptBR.occurrences.more}
      </Button>
    </nav>
  );
  return (
    <section className="task-page">
      <h1>{t.title}</h1>
      <SchoolNav />
      <p>{t.help}</p>
      <Link className="button primary" to="/alunos/novo">
        {t.newStudent}
      </Link>
      <form onSubmit={(event) => event.preventDefault()}>
        <fieldset className="student-filters">
          <legend>{t.filters}</legend>
          <TextField
            label={t.search}
            hint={t.searchHelp}
            value={filters.q}
            maxLength={200}
            onChange={(e) => change({ q: e.target.value })}
          />
          <StudentClassFilter value={filters.classId} onChange={(classId) => change({ classId })} />
          <SelectField
            label={t.statusFilter}
            value={filters.status}
            onChange={(status) => change({ status: status as StudentListFilters["status"] })}
          >
            <option value="all">{t.allStatuses}</option>
            <option value="active">{t.onlyActive}</option>
            <option value="inactive">{t.onlyInactive}</option>
          </SelectField>
          <Button variant="quiet" onClick={() => change(studentListFiltersSchema.parse({}))}>
            {t.clearFilters}
          </Button>
        </fieldset>
      </form>
      {!data ? (
        error ? (
          <LoadState
            error={error}
            retry={() => {
              focusResults.current = true;
              setVersion((v) => v + 1);
            }}
          />
        ) : (
          <p role="status">{t.loading}</p>
        )
      ) : (
        <>
          <h2 ref={resultsHeading} tabIndex={-1}>
            {t.results}
          </h2>
          <p role="status">{t.resultCount(data.total, data.pageSize)}</p>
          {pager}
          {!data.items.length && <p>{t.empty}</p>}
          <ul className="school-list">
            {data.items.map((s) => (
              <li key={s.id} className="task-card">
                <h2>
                  <Link className="text-link" to={`/alunos/${s.id}`}>
                    {s.fullName}
                  </Link>
                </h2>
                <p>
                  {s.className && s.classYear && s.classShift
                    ? t.classLabel(s.className, s.classYear, t.shifts[s.classShift])
                    : t.noClass}
                </p>
                <p>{s.active ? t.active : t.inactive}</p>
                <Link className="button secondary" to={`/alunos/${s.id}/editar`}>
                  {t.editStudent}
                </Link>
              </li>
            ))}
          </ul>
          {!!data.items.length && pager}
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
