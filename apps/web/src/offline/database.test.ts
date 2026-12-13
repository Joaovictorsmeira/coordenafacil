import "fake-indexeddb/auto";
import type { SyncItem } from "@coordenafacil/shared";
import { afterEach, expect, it } from "vitest";
import { occurrenceId } from "../lib/occurrence-id.ts";
import {
  canTransition,
  OfflineDatabase,
  type OfflineIdentity,
  offlineLimits,
  retryDelay,
} from "./database.ts";

const databases: OfflineDatabase[] = [];
function database(limits = offlineLimits) {
  const db = new OfflineDatabase(`offline-test-${crypto.randomUUID()}`, limits);
  databases.push(db);
  return db;
}
const identity = (): OfflineIdentity => ({
  user: {
    id: crypto.randomUUID(),
    name: "Pessoa Fictícia",
    role: "teacher",
    mustChangePassword: false,
  },
  expiresAt: "2030-01-01T00:00:00Z",
  idleExpiresAt: "2030-01-01T00:00:00Z",
});
const item = (userId: string): Extract<SyncItem, { kind: "occurrence" }> => ({
  kind: "occurrence",
  userId,
  data: {
    id: occurrenceId(),
    studentId: crypto.randomUUID(),
    typeId: crypto.randomUUID(),
    occurredAt: "2026-12-11T12:00:00Z",
    client_created_at: "2026-12-11T12:00:00Z",
    description: "Relato fictício com acentuação.",
  },
});
afterEach(async () => {
  for (const db of databases.splice(0)) await db.delete();
});

it("shares one account generation across tabs and validates the minimum reference cache and quota", async () => {
  const db = database({ ...offlineLimits, referenceBytes: 300 }),
    owner = identity();
  const first = await db.configure(owner),
    second = await db.configure(owner);
  expect(first.epoch).toBe(second.epoch);
  const bootstrap = {
    userId: owner.user.id,
    generatedAt: "2026-12-11T12:00:00Z",
    students: [],
    classes: [],
  };
  await db.cache(first.epoch, bootstrap);
  await expect(
    db.cache(first.epoch, { ...bootstrap, userId: crypto.randomUUID() }),
  ).rejects.toMatchObject({ code: "OFFLINE_ACCOUNT_CHANGED" });
  await expect(
    db.cache(first.epoch, {
      ...bootstrap,
      students: [
        { id: crypto.randomUUID(), fullName: "F".repeat(300), classId: null, className: null },
      ],
    }),
  ).rejects.toMatchObject({ code: "OFFLINE_FULL" });
  expect((await db.context.get("current"))?.bootstrap).toEqual(bootstrap);
  expect(Object.keys((await db.context.get("current"))?.identity ?? {}).sort()).toEqual([
    "expiresAt",
    "idleExpiresAt",
    "user",
  ]);
  await db.renew(first.epoch, { ...owner, idleExpiresAt: "2031-01-01T00:00:00Z" });
  expect((await db.context.get("current"))?.identity.idleExpiresAt).toBe("2031-01-01T00:00:00Z");
});

it("permits only the queue state transitions and bounds increasing retry delays", () => {
  expect(canTransition("pending", "syncing")).toBe(true);
  for (const terminal of ["synced", "failed", "needs_review"] as const)
    expect(canTransition("syncing", terminal)).toBe(true);
  expect(canTransition("synced", "pending")).toBe(false);
  expect(canTransition("pending", "synced")).toBe(false);
  expect(canTransition("needs_review", "syncing")).toBe(false);
  expect([1, 2, 3, 8, 99].map(retryDelay)).toEqual([1000, 2000, 4000, 128000, 300000]);
});

it("keeps only the neutral duplicate reason on a delivered receipt without retrying the saved record", async () => {
  const db = database(),
    owner = identity(),
    context = await db.configure(owner);
  await db.enqueue(context.epoch, item(owner.user.id));
  const [row] = await db.claim(context.epoch);
  if (!row) throw new Error("Missing fixture");
  await db.finish(context.epoch, row, {
    id: row.id,
    kind: row.kind,
    status: "synced",
    reason: "possible_duplicate",
  });
  expect(await db.queue.get(row.id)).toMatchObject({
    status: "synced",
    data: null,
    bytes: 0,
    reviewReason: "possible_duplicate",
  });
  expect(await db.claim(context.epoch)).toHaveLength(0);
  await db.completeReview(context.epoch, row.id);
  expect((await db.queue.get(row.id))?.reviewReason).toBeUndefined();
  expect((await db.queue.get(row.id))?.status).toBe("synced");
});
it("keeps one immutable UUID item for repeat clicks and refuses changed content", async () => {
  const db = database(),
    owner = identity(),
    context = await db.configure(owner),
    input = item(owner.user.id);
  await db.enqueue(context.epoch, input);
  await db.enqueue(context.epoch, input);
  expect(await db.queue.count()).toBe(1);
  await expect(
    db.enqueue(context.epoch, { ...input, data: { ...input.data, description: "Alterado." } }),
  ).rejects.toMatchObject({ code: "OFFLINE_ITEM_CONFLICT" });
});
it("enforces UTF-8 byte limits exactly and leaves existing records intact when full", async () => {
  const owner = identity(),
    input = item(owner.user.id),
    bytes = new TextEncoder().encode(JSON.stringify(input)).byteLength;
  const db = database({ ...offlineLimits, bytes }),
    context = await db.configure(owner);
  await db.enqueue(context.epoch, input);
  expect((await db.queue.toArray())[0]?.bytes).toBe(bytes);
  await expect(db.enqueue(context.epoch, item(owner.user.id))).rejects.toMatchObject({
    code: "OFFLINE_FULL",
  });
  expect(await db.queue.count()).toBe(1);
});
it("checks concurrent enqueues atomically instead of exceeding the item limit", async () => {
  const db = database({ ...offlineLimits, items: 1 }),
    owner = identity(),
    context = await db.configure(owner);
  const results = await Promise.allSettled([
    db.enqueue(context.epoch, item(owner.user.id)),
    db.enqueue(context.epoch, item(owner.user.id)),
  ]);
  expect(results.filter((result) => result.status === "fulfilled")).toHaveLength(1);
  expect(await db.queue.count()).toBe(1);
});
it("claims atomically across tabs, recovers abandoned leases and ignores stale completions", async () => {
  const db = database(),
    peer = new OfflineDatabase(db.name),
    owner = identity(),
    context = await db.configure(owner);
  await db.enqueue(context.epoch, item(owner.user.id));
  const claims = await Promise.all([
    db.claim(context.epoch, 1000),
    peer.claim(context.epoch, 1000),
  ]);
  const first = claims.flat()[0];
  if (!first) throw new Error("Missing claimed fixture");
  expect(claims.flat()).toHaveLength(1);
  expect(await db.claim(context.epoch, 1001)).toHaveLength(0);
  const [next] = await db.claim(context.epoch, 181001);
  if (!next) throw new Error("Missing reclaimed fixture");
  await db.finish(context.epoch, first, { id: first.id, kind: first.kind, status: "synced" });
  expect((await db.queue.get(first.id))?.status).toBe("syncing");
  await db.finish(context.epoch, next, { id: next.id, kind: next.kind, status: "synced" });
  expect(await db.queue.get(first.id)).toMatchObject({ status: "synced", data: null, bytes: 0 });
  peer.close();
});
it("backs off transient failures, keeps review items out of automatic retries and allows explicit retry", async () => {
  const db = database(),
    owner = identity(),
    context = await db.configure(owner);
  await db.enqueue(context.epoch, item(owner.user.id));
  const [row] = await db.claim(context.epoch, 1000);
  if (!row) throw new Error("Missing claimed fixture");
  await db.finish(
    context.epoch,
    row,
    { id: row.id, kind: row.kind, status: "failed", code: "NETWORK" },
    1000,
  );
  expect(await db.claim(context.epoch, 1999)).toHaveLength(0);
  const [next] = await db.claim(context.epoch, 2000);
  if (!next) throw new Error("Missing retry fixture");
  await db.finish(context.epoch, next, {
    id: next.id,
    kind: next.kind,
    status: "needs_review",
    code: "FORBIDDEN",
  });
  expect(await db.claim(context.epoch, 999999)).toHaveLength(0);
  await db.retry(context.epoch, row.id);
  expect(await db.claim(context.epoch, 999999)).toHaveLength(1);
});
it("binds every write to an owner and generation, purges on account switch and clears on logout", async () => {
  const db = database(),
    owner = identity(),
    context = await db.configure(owner),
    nextOwner = identity();
  await expect(db.enqueue(context.epoch, item(nextOwner.user.id))).rejects.toMatchObject({
    code: "OFFLINE_ACCOUNT_CHANGED",
  });
  await db.enqueue(context.epoch, item(owner.user.id));
  const next = await db.configure(nextOwner);
  expect(await db.queue.count()).toBe(0);
  await expect(db.enqueue(context.epoch, item(owner.user.id))).rejects.toMatchObject({
    code: "OFFLINE_ACCOUNT_CHANGED",
  });
  await db.enqueue(next.epoch, item(nextOwner.user.id));
  const [row] = await db.claim(next.epoch);
  if (!row) throw new Error("Missing claimed fixture");
  await db.clear();
  await expect(
    db.finish(next.epoch, row, { id: row.id, kind: row.kind, status: "synced" }),
  ).rejects.toMatchObject({ code: "OFFLINE_ACCOUNT_CHANGED" });
  expect(await db.queue.count()).toBe(0);
  expect(await db.context.count()).toBe(0);
});
it("counts encoded certificate files in the same quota and releases content after successful delivery", async () => {
  const db = database({ ...offlineLimits, bytes: 2000 }),
    owner = identity(),
    context = await db.configure(owner);
  const input: SyncItem = {
    kind: "certificate",
    userId: owner.user.id,
    data: {
      id: occurrenceId(),
      studentId: crypto.randomUUID(),
      startDate: "2026-12-11",
      endDate: "2026-12-12",
      notes: "",
      attachment: { contentBase64: "a".repeat(1200) },
    },
  };
  await db.enqueue(context.epoch, input);
  await expect(
    db.enqueue(context.epoch, { ...input, data: { ...input.data, id: occurrenceId() } }),
  ).rejects.toMatchObject({ code: "OFFLINE_FULL" });
  const [row] = await db.claim(context.epoch);
  if (!row) throw new Error("Missing claimed fixture");
  await db.finish(context.epoch, row, { id: row.id, kind: row.kind, status: "synced" });
  await db.enqueue(context.epoch, { ...input, data: { ...input.data, id: occurrenceId() } });
  expect((await db.queue.get(row.id))?.data).toBeNull();
});
