import { duplicateReviewResultSchema } from "@coordenafacil/shared";
import { useState } from "react";
import { codeOf, http } from "../lib/http.ts";
import { offline } from "../offline/runtime.ts";
import { errorMessage, ptBR } from "../strings/pt-BR.ts";
import { Alert, Button } from "./ui.tsx";

export type DuplicateChoice = "keep" | "later" | "withdraw";
export function DuplicateWarning({
  id,
  onDecision,
}: {
  id: string;
  onDecision?: (choice: DuplicateChoice) => void;
}) {
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [done, setDone] = useState(false);
  async function choose(choice: DuplicateChoice) {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      await http(
        `/api/occurrences/${id}/${choice === "withdraw" ? "withdraw" : "duplicate-review"}`,
        duplicateReviewResultSchema,
        choice === "withdraw" ? {} : { decision: choice },
      );
      await offline.completeReview(id);
      setDone(true);
      onDecision?.(choice);
    } catch (reason) {
      setError(errorMessage(codeOf(reason)));
    } finally {
      setBusy(false);
    }
  }
  if (done) return null;
  return (
    <section className="task-card" aria-label={ptBR.duplicates.title} aria-busy={busy}>
      <Alert>
        <p>{ptBR.duplicates.message}</p>
        <p>{ptBR.duplicates.savedHelp}</p>
      </Alert>
      {error && <Alert tone="error">{error}</Alert>}
      <div className="actions">
        <Button disabled={busy} onClick={() => void choose("keep")}>
          {ptBR.duplicates.keep}
        </Button>
        <Button variant="secondary" disabled={busy} onClick={() => void choose("withdraw")}>
          {ptBR.duplicates.withdraw}
        </Button>
        <Button variant="quiet" disabled={busy} onClick={() => void choose("later")}>
          {ptBR.duplicates.later}
        </Button>
      </div>
    </section>
  );
}
