import {
  type StudentSummary,
  studentSearchResultsSchema,
  studentSearchSchema,
} from "@coordenafacil/shared";
import { type FormEvent, useEffect, useRef, useState } from "react";
import { codeOf, http } from "../lib/http.ts";
import { errorMessage, ptBR } from "../strings/pt-BR.ts";
import { Alert, Button, ChoiceButtons, TextField } from "./ui.tsx";

const t = ptBR.occurrences;
export function StudentSearch({
  selectedId,
  onSelect,
}: {
  selectedId: string | undefined;
  onSelect: (student: StudentSummary) => void;
}) {
  const [query, setQuery] = useState(""),
    [results, setResults] = useState<StudentSummary[]>(),
    [pending, setPending] = useState(false),
    [error, setError] = useState("");
  const request = useRef<AbortController | null>(null);
  useEffect(() => () => request.current?.abort(), []);
  function change(value: string) {
    request.current?.abort();
    setQuery(value);
    setResults(undefined);
    setPending(false);
    setError("");
  }
  async function search(event: FormEvent) {
    event.preventDefault();
    const input = studentSearchSchema.safeParse({ q: query });
    if (!input.success) {
      setError(t.searchInvalid);
      return;
    }
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    setPending(true);
    setError("");
    setResults(undefined);
    try {
      const data = await http(
        "/api/students/search",
        studentSearchResultsSchema,
        input.data,
        controller.signal,
      );
      if (!controller.signal.aborted) setResults(data.students);
    } catch (reason) {
      if (!controller.signal.aborted) setError(errorMessage(codeOf(reason)));
    } finally {
      if (!controller.signal.aborted) setPending(false);
    }
  }
  return (
    <form className="student-search" onSubmit={search}>
      <TextField
        label={t.searchName}
        hint={t.searchHint}
        type="search"
        autoComplete="off"
        maxLength={200}
        value={query}
        onChange={(event) => change(event.target.value)}
      />
      <Button type="submit" variant="secondary" disabled={pending}>
        {pending ? t.searching : t.search}
      </Button>
      {error && <Alert tone="error">{error}</Alert>}
      {results &&
        (results.length ? (
          <ChoiceButtons
            legend={t.searchResults}
            value={selectedId ?? ""}
            options={results.map((student) => ({
              value: student.id,
              label: `${student.fullName} · ${student.className ?? t.noClass}`,
            }))}
            onChange={(id) => {
              const student = results.find((item) => item.id === id);
              if (student) onSelect(student);
            }}
          />
        ) : (
          <Alert>{t.searchEmpty}</Alert>
        ))}
    </form>
  );
}
