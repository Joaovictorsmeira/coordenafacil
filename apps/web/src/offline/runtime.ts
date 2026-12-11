import { type SyncItem, syncBootstrapSchema, syncResponseSchema } from "@coordenafacil/shared";
import { Dexie, liveQuery } from "dexie";
import type { z } from "zod";
import {
  codeOf,
  HttpError,
  http,
  type Session,
  sessionSchema,
  setSessionToken,
} from "../lib/http.ts";
import { schoolDay } from "../lib/school-time.ts";
import {
  type OfflineContext,
  OfflineDatabase,
  type OfflineIdentity,
  offlineDatabaseName,
  offlineIdentitySchema,
  type QueueRow,
} from "./database.ts";

export const sharedComputerKey = "coordenafacil-shared";
export const logoutPendingKey = "coordenafacil-logout-pending";
export function preference(key: string) {
  try {
    return localStorage.getItem(key) === "true";
  } catch {
    return key === sharedComputerKey;
  }
}
export function savePreference(key: string, value: boolean) {
  try {
    if (value) localStorage.setItem(key, "true");
    else localStorage.removeItem(key);
  } catch {}
}
type View = {
  online: boolean;
  enabled: boolean;
  ready: boolean;
  pending: number;
  rows: QueueRow[];
  error: string;
  sent: boolean;
};
class OfflineRuntime {
  private db: OfflineDatabase | undefined;
  private context: OfflineContext | undefined;
  private listeners = new Set<() => void>();
  private watch?: { unsubscribe: () => void };
  private controller?: AbortController;
  private generation = 0;
  private busy = false;
  private view: View = {
    online: typeof navigator === "undefined" || navigator.onLine,
    enabled: false,
    ready: false,
    pending: 0,
    rows: [],
    error: "",
    sent: false,
  };
  verified: (session: Session) => void = () => {};
  invalidated: () => void = () => {};
  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };
  snapshot = () => this.view;
  private update(changes: Partial<View>) {
    this.view = { ...this.view, ...changes };
    for (const listener of this.listeners) listener();
  }
  constructor() {
    if (typeof window === "undefined") return;
    window.addEventListener("offline", () => this.update({ online: false }));
    window.addEventListener("online", () => {
      this.update({ online: true });
      void this.refresh().then(() => this.flush());
    });
    window.addEventListener("storage", (event) => {
      if (
        (event.key === sharedComputerKey && event.newValue === "true") ||
        (event.key === logoutPendingKey && event.newValue === "true")
      ) {
        this.stop();
        this.invalidated();
      }
    });
    // No heartbeat: network requests happen only while there are records to send.
    window.setInterval(() => {
      if (navigator.onLine && this.view.pending > 0) void this.flush();
    }, 1000);
  }
  private database() {
    this.db ??= new OfflineDatabase();
    return this.db;
  }
  private stop() {
    this.generation++;
    this.controller?.abort();
    this.watch?.unsubscribe();
    this.context = undefined;
    this.busy = false;
    this.update({ enabled: false, ready: false, pending: 0, rows: [], sent: false, error: "" });
  }
  async setShared(shared: boolean) {
    savePreference(sharedComputerKey, shared);
    if (shared) await this.clear();
  }
  async clear() {
    this.stop();
    if (this.db) {
      await this.db.clear();
      this.db.close();
      this.db = undefined;
    }
    // Remove the database as well: shared mode must not create persistent offline stores.
    await Dexie.delete(offlineDatabaseName);
  }
  async restore(): Promise<OfflineIdentity | undefined> {
    if (preference(sharedComputerKey) || preference(logoutPendingKey)) return;
    try {
      const value = (await this.database().context.get("current"))?.identity;
      return value ? offlineIdentitySchema.parse(value) : undefined;
    } catch {
      this.update({ error: "OFFLINE_STORAGE" });
      return;
    }
  }
  async activate(identity: OfflineIdentity) {
    this.stop();
    if (preference(sharedComputerKey) || identity.user.mustChangePassword) return;
    const generation = this.generation;
    try {
      const db = this.database(),
        context = await db.configure(identity);
      if (generation !== this.generation) return;
      this.context = context;
      this.controller = new AbortController();
      this.update({ enabled: true, ready: !!context.bootstrap });
      this.watch = liveQuery(async () => {
        await db.current(context.epoch);
        return db.queue.where("userId").equals(identity.user.id).toArray();
      }).subscribe({
        next: (all) => {
          if (generation !== this.generation) return;
          const rows = all.filter((row) => row.status !== "synced");
          this.update({
            rows,
            pending: rows.length,
            sent: all.some((row) => row.status === "synced"),
          });
        },
        error: () => {
          if (generation === this.generation) {
            this.stop();
            this.invalidated();
          }
        },
      });
      await this.refresh();
      if (generation === this.generation) void this.flush();
    } catch {
      if (generation === this.generation) this.update({ enabled: false, error: "OFFLINE_STORAGE" });
    }
  }
  async refresh() {
    const context = this.context,
      generation = this.generation;
    if (!context || !navigator.onLine) return;
    try {
      const bootstrap = await http(
        "/api/sync/bootstrap",
        syncBootstrapSchema,
        undefined,
        this.controller?.signal,
      );
      if (generation !== this.generation) return;
      await this.database().cache(context.epoch, bootstrap);
      if (generation !== this.generation) return;
      this.context = { ...context, bootstrap };
      this.update({ ready: true, online: true, error: "" });
    } catch (error) {
      if (generation !== this.generation) return;
      const code = codeOf(error);
      if (code === "OFFLINE_ACCOUNT_CHANGED") {
        this.stop();
        this.invalidated();
        return;
      }
      this.update({
        ...(code === "NETWORK" ? { online: false } : {}),
        error: code === "NETWORK" && context.bootstrap ? "" : code,
      });
    }
  }
  private bootstrap() {
    if (!this.view.enabled || !this.context?.bootstrap) throw new HttpError("OFFLINE_NOT_READY");
    return this.context.bootstrap;
  }
  fallback(path: string, body?: unknown): unknown {
    const bootstrap = this.bootstrap();
    if (path === "/api/students/lookup")
      return {
        students: bootstrap.students,
        classes: bootstrap.classes,
        recentStudentIds: [],
      };
    if (path === "/api/occurrences/options" && bootstrap.occurrenceOptions)
      return { ...bootstrap.occurrenceOptions, actors: [] };
    if (path === "/api/certificates/options" && bootstrap.certificateOptions)
      return {
        ...bootstrap.certificateOptions,
        today: schoolDay(new Date(), bootstrap.certificateOptions.timezone),
      };
    if (path === "/api/students/search") {
      const query =
        body && typeof body === "object" && "q" in body && typeof body.q === "string" ? body.q : "";
      const normalize = (text: string) =>
        text
          .normalize("NFD")
          .replace(/[\u0300-\u036f]/g, "")
          .toLocaleLowerCase("pt-BR");
      return {
        students: bootstrap.students
          .filter((student) => normalize(student.fullName).includes(normalize(query)))
          .slice(0, 20),
      };
    }
    throw new HttpError("NETWORK");
  }
  async request<T>(
    path: string,
    schema: z.ZodType<T>,
    body?: unknown,
    signal?: AbortSignal,
  ): Promise<T> {
    try {
      return await http(path, schema, body, signal);
    } catch (error) {
      if (signal?.aborted || codeOf(error) !== "NETWORK") throw error;
      this.update({ online: false });
      if (!this.view.enabled || !this.view.ready) throw error;
      return schema.parse(this.fallback(path, body));
    }
  }
  async enqueue(item: SyncItem) {
    const context = this.context;
    if (!context || !this.view.enabled || !this.view.ready)
      throw new HttpError("OFFLINE_NOT_READY");
    try {
      const row = await this.database().enqueue(context.epoch, item);
      void this.flush();
      return row;
    } catch (error) {
      if (error instanceof HttpError) throw error;
      throw new HttpError("OFFLINE_STORAGE");
    }
  }
  async pendingCount() {
    if (!this.context) return 0;
    await this.database().current(this.context.epoch);
    return this.database()
      .queue.filter((row) => row.status !== "synced")
      .count();
  }
  async retry(id?: string) {
    if (!this.context) return;
    await this.database().retry(this.context.epoch, id);
    await this.refresh();
    await this.flush();
  }
  async discard(id: string) {
    if (this.context) await this.database().discard(this.context.epoch, id);
  }
  async flush() {
    const context = this.context,
      generation = this.generation;
    if (this.busy || !context || !navigator.onLine) return;
    this.busy = true;
    let rows: QueueRow[] = [];
    try {
      const db = this.database();
      rows = await db.claim(context.epoch);
      if (!rows.length) return;
      // The cookie may have changed in another tab. Never send under a different account.
      const session = await http("/api/auth/me", sessionSchema, undefined, this.controller?.signal);
      if (generation !== this.generation) return;
      if (session.user.id !== context.identity.user.id)
        throw new HttpError("OFFLINE_ACCOUNT_CHANGED");
      setSessionToken(session.csrfToken);
      this.verified(session);
      const { email: _email, ...user } = session.user;
      await db.renew(context.epoch, {
        user,
        expiresAt: session.expiresAt,
        idleExpiresAt: session.idleExpiresAt,
      });
      const signal = AbortSignal.any([
        this.controller?.signal ?? new AbortController().signal,
        AbortSignal.timeout(60_000),
      ]);
      const result = await http(
        "/api/sync/push",
        syncResponseSchema,
        {
          items: rows.map((row) => ({
            id: row.id,
            kind: row.kind,
            userId: row.userId,
            data: row.data,
          })),
        },
        signal,
      );
      if (generation !== this.generation) return;
      for (const row of rows) {
        const item = result.items.find((item) => item.id === row.id && item.kind === row.kind);
        await db.finish(
          context.epoch,
          row,
          item ?? { id: row.id, kind: row.kind, status: "failed", code: "INTERNAL_ERROR" },
        );
      }
      this.update({ online: true, error: "" });
    } catch (error) {
      if (generation !== this.generation) return;
      const code = codeOf(error);
      if (code === "OFFLINE_ACCOUNT_CHANGED") {
        this.stop();
        this.invalidated();
        return;
      }
      for (const row of rows) {
        await this.database()
          .finish(context.epoch, row, { id: row.id, kind: row.kind, status: "failed", code })
          .catch(() => {});
      }
      this.update({ ...(code === "NETWORK" ? { online: false } : {}), error: code });
    } finally {
      if (generation === this.generation) this.busy = false;
    }
  }
}
export const offline = new OfflineRuntime();
