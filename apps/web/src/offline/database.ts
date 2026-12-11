import {
  publicUserSchema,
  type SyncBootstrap,
  type SyncItem,
  type SyncResult,
  syncBootstrapSchema,
  syncItemSchema,
  syncLimits,
} from "@coordenafacil/shared";
import { Dexie, type Table } from "dexie";
import { z } from "zod";
import { HttpError } from "../lib/http.ts";

export const offlineDatabaseName = "coordenafacil-offline";
export const offlineLimits = {
  bytes: 25 * 1024 * 1024,
  items: 50,
  referenceBytes: 5 * 1024 * 1024,
};
export const offlineIdentitySchema = z.strictObject({
  user: publicUserSchema.omit({ email: true }),
  expiresAt: z.iso.datetime(),
  idleExpiresAt: z.iso.datetime(),
});
export type OfflineIdentity = z.infer<typeof offlineIdentitySchema>;
export type QueueState = "pending" | "syncing" | "synced" | "failed" | "needs_review";
export type QueueRow = {
  id: string;
  userId: string;
  kind: SyncItem["kind"];
  data: SyncItem["data"] | null;
  digest: string;
  status: QueueState;
  bytes: number;
  createdAt: number;
  attempts: number;
  nextAttemptAt: number;
  leaseId: string;
  leaseUntil: number;
  code: string;
  reviewReason?: "possible_duplicate";
};
export type OfflineContext = {
  id: "current";
  epoch: string;
  identity: OfflineIdentity;
  bootstrap?: SyncBootstrap;
};
export function retryDelay(attempts: number) {
  return Math.min(300_000, 1000 * 2 ** Math.max(0, Math.min(9, attempts - 1)));
}
export function canTransition(from: QueueState, to: QueueState) {
  return (
    {
      pending: ["syncing"],
      syncing: ["synced", "failed", "needs_review"],
      synced: [],
      failed: ["pending", "syncing"],
      needs_review: ["pending"],
    } satisfies Record<QueueState, QueueState[]>
  )[from].some((state) => state === to);
}
export class OfflineError extends HttpError {}
export class OfflineDatabase extends Dexie {
  context!: Table<OfflineContext, string>;
  queue!: Table<QueueRow, string>;
  constructor(
    name = offlineDatabaseName,
    readonly limits = offlineLimits,
  ) {
    super(name);
    this.version(1).stores({ context: "id", queue: "id,userId,status,createdAt" });
  }
  async configure(identity: OfflineIdentity) {
    const clean = offlineIdentitySchema.parse(identity);
    return this.transaction("rw", this.context, this.queue, async () => {
      const old = await this.context.get("current");
      const same = old?.identity.user.id === clean.user.id;
      if (!same) await this.queue.clear();
      const context: OfflineContext = {
        id: "current",
        epoch: same ? old.epoch : crypto.randomUUID(),
        identity: clean,
        ...(same && old.bootstrap ? { bootstrap: old.bootstrap } : {}),
      };
      await this.context.put(context);
      return context;
    });
  }
  async current(epoch: string) {
    const context = await this.context.get("current");
    if (!context || context.epoch !== epoch) throw new OfflineError("OFFLINE_ACCOUNT_CHANGED");
    return context;
  }
  async renew(epoch: string, identity: OfflineIdentity) {
    const clean = offlineIdentitySchema.parse(identity);
    await this.transaction("rw", this.context, async () => {
      const context = await this.current(epoch);
      if (clean.user.id !== context.identity.user.id)
        throw new OfflineError("OFFLINE_ACCOUNT_CHANGED");
      await this.context.put({ ...context, identity: clean });
    });
  }
  async cache(epoch: string, input: SyncBootstrap) {
    const bootstrap = syncBootstrapSchema.parse(input);
    if (new TextEncoder().encode(JSON.stringify(bootstrap)).byteLength > this.limits.referenceBytes)
      throw new OfflineError("OFFLINE_FULL");
    await this.transaction("rw", this.context, async () => {
      const context = await this.current(epoch);
      if (bootstrap.userId !== context.identity.user.id)
        throw new OfflineError("OFFLINE_ACCOUNT_CHANGED");
      await this.context.put({ ...context, bootstrap });
    });
  }
  async enqueue(epoch: string, input: SyncItem) {
    const item = syncItemSchema.parse(input),
      json = JSON.stringify(item);
    const encoded = new TextEncoder().encode(json);
    // Cryptography and network calls must stay outside IndexedDB transactions.
    const digest = Array.from(
      new Uint8Array(await crypto.subtle.digest("SHA-256", encoded)),
      (value) => value.toString(16).padStart(2, "0"),
    ).join("");
    return this.transaction("rw", this.context, this.queue, async () => {
      const context = await this.current(epoch);
      if (item.userId !== context.identity.user.id)
        throw new OfflineError("OFFLINE_ACCOUNT_CHANGED");
      const old = await this.queue.get(item.data.id);
      if (old) {
        if (old.digest !== digest || old.userId !== item.userId || old.kind !== item.kind)
          throw new OfflineError("OFFLINE_ITEM_CONFLICT");
        return old;
      }
      const rows = await this.queue.toArray(),
        pending = rows.filter((row) => row.status !== "synced");
      if (
        pending.length >= this.limits.items ||
        pending.reduce((sum, row) => sum + row.bytes, 0) + encoded.byteLength > this.limits.bytes
      )
        throw new OfflineError("OFFLINE_FULL");
      // Keep only a small number of content-free receipts for repeat clicks.
      const receipts = rows
        .filter((row) => row.status === "synced")
        .sort((a, b) => b.createdAt - a.createdAt);
      await this.queue.bulkDelete(receipts.slice(19).map((row) => row.id));
      const row: QueueRow = {
        id: item.data.id,
        userId: item.userId,
        kind: item.kind,
        data: item.data,
        digest,
        status: "pending",
        bytes: encoded.byteLength,
        createdAt: Date.now(),
        attempts: 0,
        nextAttemptAt: 0,
        leaseId: "",
        leaseUntil: 0,
        code: "",
      };
      await this.queue.add(row);
      return row;
    });
  }
  async claim(epoch: string, now = Date.now()) {
    return this.transaction("rw", this.context, this.queue, async () => {
      const context = await this.current(epoch),
        leaseId = crypto.randomUUID();
      const rows = await this.queue.orderBy("createdAt").toArray();
      const claimed: QueueRow[] = [];
      let bytes = 100;
      for (const row of rows) {
        if (
          row.userId !== context.identity.user.id ||
          !row.data ||
          row.status === "synced" ||
          row.status === "needs_review"
        )
          continue;
        if (row.status === "syncing" && row.leaseUntil > now) continue;
        if (row.nextAttemptAt > now) continue;
        if (
          claimed.length >= syncLimits.items ||
          bytes + row.bytes + 100 > syncLimits.requestBytes - 1024
        )
          break;
        const next = {
          ...row,
          status: "syncing" as const,
          leaseId,
          leaseUntil: now + 180_000,
          attempts: row.attempts + 1,
        };
        await this.queue.put(next);
        bytes += row.bytes + 100;
        claimed.push(next);
      }
      return claimed;
    });
  }
  async finish(epoch: string, claimed: QueueRow, result: SyncResult, now = Date.now()) {
    await this.transaction("rw", this.context, this.queue, async () => {
      await this.current(epoch);
      const row = await this.queue.get(claimed.id);
      if (
        row?.status !== "syncing" ||
        row.leaseId !== claimed.leaseId ||
        result.id !== row.id ||
        result.kind !== row.kind
      )
        return;
      if (!canTransition(row.status, result.status))
        throw new OfflineError("OFFLINE_INVALID_STATE");
      await this.queue.put({
        ...row,
        status: result.status,
        code: result.code ?? "",
        nextAttemptAt: result.status === "failed" ? now + retryDelay(row.attempts) : 0,
        leaseId: "",
        leaseUntil: 0,
        ...(result.status === "synced" ? { data: null, bytes: 0 } : {}),
        ...(result.status === "synced" && result.reason ? { reviewReason: result.reason } : {}),
      });
    });
  }
  async retry(epoch: string, id?: string) {
    await this.transaction("rw", this.context, this.queue, async () => {
      const context = await this.current(epoch);
      const rows = id ? [await this.queue.get(id)] : await this.queue.toArray();
      for (const row of rows) {
        if (
          !row ||
          row.userId !== context.identity.user.id ||
          !canTransition(row.status, "pending")
        )
          continue;
        await this.queue.put({ ...row, status: "pending", code: "", nextAttemptAt: 0 });
      }
    });
  }
  async completeReview(epoch: string, id: string) {
    await this.transaction("rw", this.context, this.queue, async () => {
      const context = await this.current(epoch),
        row = await this.queue.get(id);
      if (row?.userId !== context.identity.user.id || row.status !== "synced") return;
      const { reviewReason: _reviewReason, ...receipt } = row;
      await this.queue.put(receipt);
    });
  }
  async discard(epoch: string, id: string) {
    await this.transaction("rw", this.context, this.queue, async () => {
      const context = await this.current(epoch),
        row = await this.queue.get(id);
      if (row?.userId === context.identity.user.id && row.status !== "syncing")
        await this.queue.delete(id);
    });
  }
  async clear() {
    await this.transaction("rw", this.context, this.queue, async () => {
      await this.context.clear();
      await this.queue.clear();
    });
  }
}
