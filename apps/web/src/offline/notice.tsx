import { useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { Alert, Button, ConfirmDialog } from "../components/ui.tsx";
import { formatMoment } from "../lib/school-time.ts";
import { errorMessage, ptBR } from "../strings/pt-BR.ts";
import { offline } from "./runtime.ts";
import { useOffline } from "./use-offline.ts";

const t = ptBR.offline;
export function OfflineNotice() {
  const state = useOffline(),
    location = useLocation(),
    [discard, setDiscard] = useState("");
  const review = state.reviews.find(
    (item) => item.id !== state.activeReviewId && location.pathname !== `/ocorrencias/${item.id}`,
  );
  return (
    <>
      {!state.online && (
        <Alert>{state.enabled && state.ready ? t.disconnected : t.unavailable}</Alert>
      )}
      {state.online && state.enabled && state.ready && !state.pending && (
        <details className="connection-status">
          <summary>
            <span role="status">{state.sent ? t.sent : t.connectionReady}</span>
          </summary>
          <p className="field-hint">{t.ready}</p>
        </details>
      )}
      {state.error && state.error !== "NETWORK" && (
        <Alert tone="error">{errorMessage(state.error)}</Alert>
      )}
      {review && (
        <Alert>
          <p>{ptBR.duplicates.pendingReview}</p>
          <Link className="button secondary" to={`/ocorrencias/${review.id}`}>
            {ptBR.duplicates.openReview}
          </Link>
        </Alert>
      )}
      {state.pending > 0 && (
        <details className="task-card">
          <summary>{t.pending(state.pending)}</summary>
          <p>{t.pendingHelp}</p>
          <Button
            variant="secondary"
            disabled={!state.online || state.rows.some((row) => row.status === "syncing")}
            onClick={() => void offline.retry()}
          >
            {t.sendNow}
          </Button>
          <ul className="record-list">
            {state.rows.map((row) => (
              <li key={row.id}>
                <p>
                  <strong>
                    {row.kind === "occurrence" ? ptBR.tiles.register : ptBR.certificates.title}
                  </strong>
                  {" · "}
                  {formatMoment(new Date(row.createdAt).toISOString(), "America/Sao_Paulo")}
                </p>
                <p>{t.states[row.status]}</p>
                {row.code && <p>{errorMessage(row.code)}</p>}
                {row.status === "needs_review" && <p>{t.reviewHelp}</p>}
                {(row.status === "failed" || row.status === "needs_review") && (
                  <Button
                    variant="secondary"
                    disabled={!state.online}
                    onClick={() => void offline.retry(row.id)}
                  >
                    {ptBR.retry}
                  </Button>
                )}
                {row.status !== "syncing" && (
                  <Button variant="quiet" onClick={() => setDiscard(row.id)}>
                    {t.remove}
                  </Button>
                )}
              </li>
            ))}
          </ul>
        </details>
      )}
      <ConfirmDialog
        open={!!discard}
        title={t.remove}
        confirmLabel={t.confirmRemove}
        onConfirm={() => {
          void offline.discard(discard);
          setDiscard("");
        }}
        onCancel={() => setDiscard("")}
      >
        <p>{t.removeHelp}</p>
      </ConfirmDialog>
    </>
  );
}
