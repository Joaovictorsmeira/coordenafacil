import { useState, useSyncExternalStore } from "react";
import { appUpdates } from "../lib/app-update.ts";
import { ptBR } from "../strings/pt-BR.ts";
import { Alert, Button } from "./ui.tsx";

export function AppUpdateNotice() {
  const available = useSyncExternalStore(
    appUpdates.subscribe,
    appUpdates.available,
    appUpdates.available,
  );
  const [pending, setPending] = useState(false),
    [failed, setFailed] = useState(false);
  if (!available) return null;
  async function update() {
    if (pending) return;
    setPending(true);
    setFailed(false);
    try {
      await appUpdates.apply();
    } catch {
      setFailed(true);
    } finally {
      setPending(false);
    }
  }
  return (
    <aside className="update-notice" aria-label={ptBR.updateTitle}>
      <Alert>
        <strong>{ptBR.updateTitle}</strong>
        <p>{ptBR.updateHelp}</p>
        {failed && <p>{ptBR.updateFailed}</p>}
        <Button disabled={pending} onClick={() => void update()}>
          {pending ? ptBR.updating : ptBR.updateApp}
        </Button>
      </Alert>
    </aside>
  );
}
