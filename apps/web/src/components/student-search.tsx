import {
  type StudentSummary,
  studentSearchResultsSchema,
  studentSearchSchema,
} from "@coordenafacil/shared";
import { useCallback, useEffect, useRef, useState } from "react";
import { codeOf } from "../lib/http.ts";
import { offline } from "../offline/runtime.ts";
import { errorMessage, ptBR } from "../strings/pt-BR.ts";
import { Alert, Button, ChoiceButtons, TextField } from "./ui.tsx";

const t = ptBR.occurrences;
export function StudentSearch({
  selectedId,
  onSelect,
  focusOnMount = false,
  onQueryChange,
}: {
  selectedId: string | undefined;
  onSelect: (student: StudentSummary) => void;
  focusOnMount?: boolean;
  onQueryChange?: (active: boolean) => void;
}) {
  const [query, setQuery] = useState(""),
    [results, setResults] = useState<StudentSummary[]>(),
    [pending, setPending] = useState(false),
    [error, setError] = useState("");
  const request = useRef<AbortController | null>(null);
  const container = useRef<HTMLDivElement>(null);
  useEffect(() => () => request.current?.abort(), []);
  useEffect(() => {
    if (focusOnMount) container.current?.querySelector("input")?.focus();
  }, [focusOnMount]);
  function change(value: string) {
    request.current?.abort();
    onQueryChange?.(value.trim().length > 0);
    setQuery(value);
    setResults(undefined);
    setPending(false);
    setError("");
  }
  const search = useCallback(async (term: string, controller: AbortController) => {
    if (controller.signal.aborted) return;
    setPending(true);
    setError("");
    setResults(undefined);
    try {
      const data = await offline.request(
        "/api/students/search",
        studentSearchResultsSchema,
        { q: term },
        controller.signal,
      );
      if (!controller.signal.aborted) setResults(data.students);
    } catch (reason) {
      if (!controller.signal.aborted) setError(errorMessage(codeOf(reason)));
    } finally {
      if (!controller.signal.aborted) setPending(false);
    }
  }, []);
  useEffect(() => {
    const input = studentSearchSchema.safeParse({ q: query });
    if (!input.success) return;
    const controller = new AbortController();
    request.current = controller;
    const timer = setTimeout(() => void search(input.data.q, controller), 300);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query, search]);
  function retry() {
    const input = studentSearchSchema.safeParse({ q: query });
    if (!input.success) return;
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    void search(input.data.q, controller);
  }
  return (
    <div className="student-search" ref={container}>
      <TextField
        label={t.searchName}
        hint={t.searchHint}
        type="search"
        autoComplete="off"
        maxLength={200}
        value={query}
        onChange={(event) => change(event.target.value)}
      />
      {pending && <p role="status">{t.searching}</p>}
      {error && (
        <>
          <Alert tone="error">{error}</Alert>
          <Button variant="secondary" onClick={retry}>
            {ptBR.retry}
          </Button>
        </>
      )}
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
    </div>
  );
}
