import { studentDetailSchema, studentRecordSchema } from "@coordenafacil/shared";
import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { z } from "zod";
import { LoadState } from "../components/occurrence-fields.tsx";
import { ClassSelect, StudentForm, todayAtSchool } from "../components/student-form.tsx";
import { Alert, Button, ConfirmDialog, TextField } from "../components/ui.tsx";
import { codeOf, http } from "../lib/http.ts";
import { useRemote } from "../lib/remote.ts";
import { formatDay } from "../lib/school-time.ts";
import { useSession } from "../lib/session.tsx";
import { errorMessage, ptBR } from "../strings/pt-BR.ts";
import { StudentPrivacyActions } from "./operations.tsx";
import { SchoolNav } from "./students.tsx";

const t = ptBR.students,
  empty = z.undefined();
export function StudentDetailPage({ initialEdit = false }: { initialEdit?: boolean }) {
  const { session } = useSession();
  const { id } = useParams(),
    detail = useRemote(`/api/students/${id}/details`, studentDetailSchema);
  const [edit, setEdit] = useState(initialEdit),
    [transfer, setTransfer] = useState(false),
    [classId, setClassId] = useState(""),
    [date, setDate] = useState(todayAtSchool),
    [confirm, setConfirm] = useState(false),
    [pending, setPending] = useState(false),
    [message, setMessage] = useState(""),
    [error, setError] = useState("");
  async function run(action: () => Promise<unknown>, message: string) {
    setPending(true);
    setError("");
    setMessage("");
    try {
      await action();
      setMessage(message);
      setConfirm(false);
      setTransfer(false);
      detail.refresh();
    } catch (reason) {
      setError(errorMessage(codeOf(reason)));
    } finally {
      setPending(false);
    }
  }
  if (!detail.data)
    return (
      <section className="task-page">
        <h1>{t.open}</h1>
        <LoadState error={detail.error} retry={detail.refresh} />
      </section>
    );
  const { student, enrollments } = detail.data;
  return (
    <section className="task-page" aria-busy={pending}>
      <h1>{student.fullName}</h1>
      <SchoolNav />
      {error && <Alert tone="error">{error}</Alert>}
      {message && <Alert tone="success">{message}</Alert>}
      <p>{student.active ? t.active : t.inactive}</p>
      {edit ? (
        <StudentForm
          initial={student}
          onSave={async (value) => {
            await http(`/api/students/${id}/edit`, studentRecordSchema, value);
            setEdit(false);
            setMessage(t.saved);
            detail.refresh();
          }}
        />
      ) : (
        <dl className="student-info">
          <dt>{t.registration}</dt>
          <dd>{student.registrationNumber ?? ptBR.occurrences.noDescription}</dd>
          {student.birthDate && (
            <>
              <dt>{t.birthDate}</dt>
              <dd>{formatDay(student.birthDate)}</dd>
            </>
          )}
          {student.guardianName && (
            <>
              <dt>{t.guardian}</dt>
              <dd>{student.guardianName}</dd>
            </>
          )}
          {student.guardianPhone && (
            <>
              <dt>{t.phone}</dt>
              <dd>{student.guardianPhone}</dd>
            </>
          )}
        </dl>
      )}
      <div className="actions">
        <Button variant="secondary" disabled={pending} onClick={() => setEdit(!edit)}>
          {edit ? ptBR.cancel : t.editStudent}
        </Button>
        {student.active && (
          <Button variant="secondary" disabled={pending} onClick={() => setTransfer(!transfer)}>
            {transfer ? ptBR.cancel : t.transfer}
          </Button>
        )}
        <Button
          variant="quiet"
          disabled={pending}
          onClick={() =>
            student.active
              ? setConfirm(true)
              : run(
                  () => http(`/api/students/${id}/active`, studentRecordSchema, { active: true }),
                  t.saved,
                )
          }
        >
          {student.active ? t.deactivate : t.reactivate}
        </Button>
      </div>
      {transfer && (
        <form
          className="task-card"
          onSubmit={(e) => {
            e.preventDefault();
            if (classId)
              void run(
                () => http(`/api/students/${id}/transfer`, empty, { classId, startDate: date }),
                t.transferSaved,
              );
          }}
        >
          <h2>{t.transfer}</h2>
          <p>{t.transferHelp}</p>
          <ClassSelect optional={false} value={classId} onChange={setClassId} />
          <TextField
            label={t.transferDate}
            type="date"
            value={date}
            required
            onChange={(e) => setDate(e.target.value)}
          />
          <Button type="submit" disabled={pending || !classId}>
            {t.transfer}
          </Button>
        </form>
      )}
      <h2>{t.history}</h2>
      {!enrollments.length && <p>{t.emptyHistory}</p>}
      <ul className="school-list">
        {enrollments.map((item) => (
          <li className="task-card" key={item.id}>
            <strong>{item.className}</strong>
            <p>
              {t.since} {formatDay(item.startDate)}
              {" · "}
              {item.endDate ? `${t.until} ${formatDay(item.endDate)}` : t.current}
            </p>
          </li>
        ))}
      </ul>
      {session?.user.role !== "secretary" && (
        <Link className="text-link" to={`/alunos/${id}/historico`}>
          {ptBR.occurrences.historyLink}
        </Link>
      )}
      <Link className="text-link" to="/alunos">
        {t.back}
      </Link>
      <StudentPrivacyActions id={student.id} />
      <ConfirmDialog
        open={confirm}
        title={t.deactivateTitle}
        confirmLabel={t.confirmDeactivate}
        onCancel={() => setConfirm(false)}
        onConfirm={() => {
          if (!pending)
            void run(
              () => http(`/api/students/${id}/active`, studentRecordSchema, { active: false }),
              t.saved,
            );
        }}
      >
        <p>{t.deactivateHelp}</p>
      </ConfirmDialog>
    </section>
  );
}
