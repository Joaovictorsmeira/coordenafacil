import "fake-indexeddb/auto";
import { afterEach, expect, it, vi } from "vitest";
import { occurrenceId } from "../lib/occurrence-id.ts";
import { OfflineDatabase, type OfflineIdentity } from "./database.ts";
import { OfflineRuntime } from "./runtime.ts";

afterEach(() => vi.unstubAllGlobals());
it("preserves the same account's pending records through a required password change and still warns on logout", async () => {
  const preferences = new Map<string, string>();
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => preferences.get(key) ?? null,
    setItem: (key: string, value: string) => preferences.set(key, value),
    removeItem: (key: string) => preferences.delete(key),
  });
  vi.stubGlobal("navigator", { onLine: false });
  const db = new OfflineDatabase(),
    runtime = new OfflineRuntime();
  const identity: OfflineIdentity = {
    user: {
      id: crypto.randomUUID(),
      name: "Pessoa Fictícia",
      role: "teacher",
      mustChangePassword: false,
    },
    expiresAt: "2030-01-01T00:00:00Z",
    idleExpiresAt: "2030-01-01T00:00:00Z",
  };
  try {
    const context = await db.configure(identity);
    await db.enqueue(context.epoch, {
      kind: "occurrence",
      userId: identity.user.id,
      data: {
        id: occurrenceId(),
        studentId: crypto.randomUUID(),
        typeId: crypto.randomUUID(),
        description: "Relato fictício pendente antes da troca de senha.",
        occurredAt: "2026-12-11T12:00:00Z",
        client_created_at: "2026-12-11T12:00:00Z",
      },
    });
    await runtime.activate({ ...identity, user: { ...identity.user, mustChangePassword: true } });
    expect(await db.queue.count()).toBe(1);
    expect(await runtime.pendingCount()).toBe(1);
    expect((await db.context.get("current"))?.identity.user.mustChangePassword).toBe(true);
    expect(runtime.snapshot().enabled).toBe(false);
    await runtime.activate(identity);
    expect(await runtime.pendingCount()).toBe(1);
  } finally {
    await runtime.clear();
    db.close();
  }
});
