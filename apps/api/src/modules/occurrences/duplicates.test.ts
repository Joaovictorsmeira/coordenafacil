import { randomUUID } from "node:crypto";
import { occurrenceSummarySchema, type Role, syncResponseSchema } from "@coordenafacil/shared";
import { fakerPT_BR as faker } from "@faker-js/faker";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createTestDatabase } from "../../../test/database.ts";
import { buildApp } from "../../app.ts";
import { AuthService, csrfToken } from "../../auth/service.ts";
import * as schema from "../../db/schema.ts";
import { demoPassword, seedDemo } from "../../db/seed.ts";
import { OccurrenceService } from "./service.ts";

type Actor = { id: string; role: Role; name: string; headers: Record<string, string> };
describe("possible duplicate detection, decisions and privacy", () => {
  let fixture: Awaited<ReturnType<typeof createTestDatabase>>,
    app: ReturnType<typeof buildApp>,
    service: OccurrenceService;
  let concurrentClient: ReturnType<typeof postgres>;
  const actors = new Map<string, Actor>();
  let typeId: string, otherTypeId: string, otherTypeName: string;
  const now = new Date("2026-12-11T12:00:00Z");
  const actor = (key = "teacher1") => {
    const value = actors.get(key);
    if (!value) throw new Error("Missing fictitious actor");
    return value;
  };
  const student = async () => {
    const id = randomUUID();
    await fixture.db.insert(schema.students).values({ id, fullName: faker.person.fullName() });
    return id;
  };
  const input = (studentId: string, occurredAt = now.toISOString()) => ({
    id: randomUUID(),
    studentId,
    typeId,
    occurredAt,
    client_created_at: now.toISOString(),
    description: "Relato fictício do próprio autor.",
  });
  const create = (data: ReturnType<typeof input>, key = "teacher1", aware = true) =>
    app.inject({
      method: "POST",
      url: "/api/occurrences",
      headers: { ...actor(key).headers, ...(aware ? {} : { "x-occurrence-review": "0" }) },
      payload: data,
    });
  const decide = (id: string, decision: "keep" | "later" | "withdraw", key = "teacher1") =>
    app.inject({
      method: "POST",
      url: `/api/occurrences/${id}/${decision === "withdraw" ? "withdraw" : "duplicate-review"}`,
      headers: actor(key).headers,
      payload: decision === "withdraw" ? {} : { decision },
    });
  async function flagged(key = "teacher1") {
    const studentId = await student();
    await service.create(actor("teacher2"), input(studentId));
    const data = input(studentId),
      response = await create(data, key);
    expect(response.statusCode).toBe(201);
    expect(response.json().reason).toBe("possible_duplicate");
    return data;
  }
  beforeAll(async () => {
    fixture = await createTestDatabase();
    await seedDemo(fixture.db, "development");
    concurrentClient = postgres(fixture.url, { max: 4, onnotice: () => {} });
    const concurrentDb = drizzle(concurrentClient, { schema });
    const auth = new AuthService(concurrentDb, "duplicate-test-only-auth-secret-2026!", () => now);
    service = new OccurrenceService(concurrentDb, () => now);
    app = buildApp("development", undefined, { auth });
    for (const [key, email] of Object.entries({
      teacher1: "teacher1@demo.example",
      teacher2: "teacher2@demo.example",
      coordination: "coordination@demo.example",
      direction: "direction@demo.example",
      secretary: "secretary@demo.example",
    })) {
      const [row] = await fixture.client`SELECT id,role,name FROM users WHERE email=${email}`;
      if (!row) throw new Error("Missing fictitious actor");
      const session = await auth.login(email, demoPassword, "duplicates-test");
      actors.set(key, {
        id: row.id,
        role: row.role,
        name: row.name,
        headers: {
          cookie: `session=${session.token}`,
          "x-csrf-token": csrfToken(session.token),
          "x-occurrence-review": "1",
        },
      });
    }
    const types =
      await fixture.client`SELECT id,name FROM occurrence_types WHERE active ORDER BY id LIMIT 2`;
    typeId = types[0]?.id;
    otherTypeId = types[1]?.id;
    otherTypeName = types[1]?.name;
    await app.ready();
  }, 120000);
  afterAll(async () => {
    if (app) await app.close();
    if (concurrentClient) await concurrentClient.end();
    if (fixture) await fixture.close();
  }, 30000);

  it.each([
    ["same student/day and another author", false, false, false, true],
    ["another student", true, false, false, false],
    ["same author", false, true, false, false],
    ["deleted previous record", false, false, true, false],
  ] as const)("detects %s", async (_label, anotherStudent, sameAuthor, deleted, expected) => {
    const studentId = await student(),
      previous = input(studentId);
    await service.create(actor("teacher2"), previous);
    if (deleted) await service.remove(actor("coordination"), previous.id);
    const data = input(anotherStudent ? await student() : studentId);
    const response = await create(data, sameAuthor ? "teacher2" : "teacher1");
    expect(response.statusCode).toBe(201);
    expect(response.json().reviewFlag).toBe(expected ? "possible_duplicate" : "none");
    expect(response.json().reason).toBe(expected ? "possible_duplicate" : undefined);
    const [saved] = await fixture.client`SELECT id FROM occurrences WHERE id=${data.id}`;
    expect(saved?.id).toBe(data.id);
  });
  it.each([
    ["2026-12-11T02:59:59Z", "2026-12-11T03:00:00Z", false],
    ["2026-12-11T03:00:00Z", "2026-12-12T02:59:59Z", true],
    ["2026-12-12T02:59:59Z", "2026-12-12T03:00:00Z", false],
  ])("uses the school day across UTC boundaries: %s and %s", async (first, second, expected) => {
    const studentId = await student();
    await service.create(actor("teacher2"), input(studentId, String(first)));
    const response = await create(input(studentId, String(second)));
    expect(response.json().reason === "possible_duplicate").toBe(expected);
  });
  it("saves both records and reveals only the neutral reason, including in the first author's history", async () => {
    const studentId = await student(),
      first = input(studentId);
    await service.create(actor(), first);
    const second = {
      ...input(studentId),
      typeId: otherTypeId,
      description: "Conteúdo fictício reservado do outro registro.",
    };
    const response = await create(second, "teacher2");
    const body = response.json();
    expect(body.id).toBe(second.id);
    expect(body.reason).toBe("possible_duplicate");
    expect(
      Object.keys(body).filter((key) => !Object.keys(occurrenceSummarySchema.shape).includes(key)),
    ).toEqual([]);
    const firstResponse = await app.inject({
      url: `/api/occurrences/${first.id}`,
      headers: actor().headers,
    });
    const serialized = JSON.stringify(firstResponse.json());
    for (const secret of [
      second.id,
      actor("teacher2").id,
      actor("teacher2").name,
      second.description,
      otherTypeId,
      otherTypeName,
    ])
      expect(serialized).not.toContain(secret);
    expect(firstResponse.json().occurrence.reviewFlag).toBe("possible_duplicate");
    expect(
      firstResponse
        .json()
        .events.some((event: { action: string }) => event.action === "occurrence.duplicate.flag"),
    ).toBe(false);
    const rows =
      await fixture.client`SELECT review_flag FROM occurrences WHERE student_id=${studentId}`;
    expect(rows).toHaveLength(2);
    expect(rows.every((row) => row.review_flag === "possible_duplicate")).toBe(true);
    expect(
      (await app.inject({ url: `/api/occurrences/${second.id}`, headers: actor().headers }))
        .statusCode,
    ).toBe(403);
  });
  it("keeps the legacy response contract for older installed clients", async () => {
    const data = await flagged();
    const response = await create(data, "teacher1", false);
    expect(
      occurrenceSummarySchema.omit({ reviewFlag: true, reason: true }).safeParse(response.json())
        .success,
    ).toBe(true);
    expect(response.json().reason).toBeUndefined();
    const oldHeaders = { ...actor().headers, "x-occurrence-review": "0" };
    const list = await app.inject({
      url: `/api/occurrences?studentId=${data.studentId}`,
      headers: oldHeaders,
    });
    expect(
      list
        .json()
        .items.every(
          (item: Record<string, unknown>) => !("reviewFlag" in item) && !("reason" in item),
        ),
    ).toBe(true);
  });
  it.each([false, true])(
    "serializes concurrent authors and keeps completed decisions (uppercase student UUID: %s)",
    async (uppercase) => {
      const studentId = await student(),
        first = input(studentId),
        second = input(studentId);
      if (uppercase) second.studentId = studentId.toUpperCase();
      // Hold both requests before INSERT, after detection, to reproduce a missed concurrent match.
      await fixture.client.unsafe(
        "CREATE FUNCTION duplicate_insert_barrier() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN PERFORM pg_advisory_xact_lock(4813261011); RETURN NEW; END $$; CREATE TRIGGER duplicate_insert_barrier BEFORE INSERT ON occurrences FOR EACH ROW EXECUTE FUNCTION duplicate_insert_barrier();",
      );
      let release: () => void = () => {},
        acquired: () => void = () => {};
      const waiting = new Promise<void>((resolve) => {
        release = resolve;
      });
      const ready = new Promise<void>((resolve) => {
        acquired = resolve;
      });
      const barrier = fixture.client.begin(async (tx) => {
        await tx`SELECT pg_advisory_xact_lock(4813261011)`;
        acquired();
        await waiting;
      });
      await ready;
      const requests = Promise.all([create(first), create(second, "teacher2")]);
      try {
        await expect
          .poll(
            async () => {
              const [row] =
                await concurrentClient`SELECT count(*)::int AS n FROM pg_locks WHERE locktype='advisory' AND NOT granted AND database=(SELECT oid FROM pg_database WHERE datname=current_database())`;
              return row?.n;
            },
            { timeout: 5000, interval: 20 },
          )
          .toBe(2);
        release();
        await barrier;
        await requests;
      } finally {
        release();
        await barrier;
        await requests;
        await fixture.client.unsafe(
          "DROP TRIGGER duplicate_insert_barrier ON occurrences; DROP FUNCTION duplicate_insert_barrier();",
        );
      }
      const rows =
        await fixture.client`SELECT review_flag FROM occurrences WHERE student_id=${studentId}`;
      expect(rows).toHaveLength(2);
      expect(rows.every((row) => row.review_flag === "possible_duplicate")).toBe(true);
      expect((await decide(first.id, "keep")).statusCode).toBe(200);
      const retry = await create(first);
      expect(retry.json().reviewFlag).toBe("none");
      expect(retry.json().reason).toBeUndefined();
      const events =
        await fixture.client`SELECT id FROM audit_log WHERE entity_id=${first.id} AND action='occurrence.create'`;
      expect(events).toHaveLength(1);
    },
    30000,
  );
  for (const key of ["teacher1", "coordination", "direction"]) {
    it(`allows only the flagged author to decide (${key}) and audits each choice`, async () => {
      const data = await flagged(key);
      expect(
        (await decide(data.id, "withdraw", key === "direction" ? "coordination" : "direction"))
          .statusCode,
      ).toBe(403);
      expect((await decide(data.id, "later", key)).json()).toMatchObject({
        id: data.id,
        reviewFlag: "possible_duplicate",
        withdrawn: false,
      });
      expect((await decide(data.id, "keep", key)).json()).toMatchObject({
        id: data.id,
        reviewFlag: "none",
        withdrawn: false,
      });
      expect((await decide(data.id, "withdraw", key)).statusCode).toBe(403);
      const other = await flagged(key);
      expect((await decide(other.id, "withdraw", key)).json()).toMatchObject({
        withdrawn: true,
        reviewFlag: "none",
      });
      const [row] =
        await fixture.client`SELECT deleted_at,deleted_reason FROM occurrences WHERE id=${other.id}`;
      expect(row?.deleted_at).not.toBeNull();
      expect(row?.deleted_reason).toBe("withdrawn_duplicate");
      const logs =
        await fixture.client`SELECT action,actor_id FROM audit_log WHERE entity_id IN (${data.id},${other.id}) AND action IN ('occurrence.duplicate.defer','occurrence.duplicate.keep','occurrence.withdraw') ORDER BY id`;
      expect(logs.map((log) => log.action)).toEqual([
        "occurrence.duplicate.defer",
        "occurrence.duplicate.keep",
        "occurrence.withdraw",
      ]);
      expect(logs.every((log) => log.actor_id === actor(key).id)).toBe(true);
      expect((await decide(other.id, "withdraw", key)).statusCode).toBe(403);
    });
  }
  it("requires session, role and CSRF and rejects unflagged decisions", async () => {
    const data = await flagged();
    for (const suffix of ["duplicate-review", "withdraw"]) {
      const payload = suffix === "withdraw" ? {} : { decision: "keep" };
      expect(
        (
          await app.inject({
            method: "POST",
            url: `/api/occurrences/${data.id}/${suffix}`,
            payload,
          })
        ).statusCode,
      ).toBe(401);
      expect(
        (
          await app.inject({
            method: "POST",
            url: `/api/occurrences/${data.id}/${suffix}`,
            headers: actor("secretary").headers,
            payload,
          })
        ).statusCode,
      ).toBe(403);
      expect(
        (
          await app.inject({
            method: "POST",
            url: `/api/occurrences/${data.id}/${suffix}`,
            headers: { cookie: actor().headers.cookie },
            payload,
          })
        ).statusCode,
      ).toBe(403);
    }
    const plain = input(await student());
    await create(plain);
    expect((await decide(plain.id, "withdraw")).statusCode).toBe(403);
    expect((await decide(plain.id, "keep")).statusCode).toBe(403);
  });
  it("returns only the reason after sync and never creates another copy on retry", async () => {
    const studentId = await student();
    await service.create(actor("coordination"), input(studentId));
    const uuid = randomUUID(),
      key = `${uuid.slice(0, 14)}7${uuid.slice(15)}`,
      data = { ...input(studentId), id: key };
    const payload = { items: [{ id: key, kind: "occurrence", userId: actor().id, data }] };
    for (let retry = 0; retry < 2; retry++) {
      const response = await app.inject({
        method: "POST",
        url: "/api/sync/push",
        headers: actor().headers,
        payload,
      });
      expect(response.statusCode).toBe(200);
      expect(syncResponseSchema.parse(response.json()).items).toEqual([
        { id: key, kind: "occurrence", status: "synced", reason: "possible_duplicate" },
      ]);
    }
    expect(await fixture.client`SELECT id FROM occurrences WHERE id=${key}`).toHaveLength(1);
    expect(
      await fixture.client`SELECT id FROM audit_log WHERE entity_id=${key} AND action='occurrence.create'`,
    ).toHaveLength(1);
  });
  it("rolls back both flags and the new record if duplicate auditing fails", async () => {
    const studentId = await student(),
      first = input(studentId),
      second = input(studentId);
    await service.create(actor("teacher2"), first);
    await fixture.client.unsafe(
      "CREATE FUNCTION reject_duplicate_audit() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN IF NEW.action = 'occurrence.duplicate.flag' THEN RAISE EXCEPTION 'fixture failure'; END IF; RETURN NEW; END $$; CREATE TRIGGER reject_duplicate_audit BEFORE INSERT ON audit_log FOR EACH ROW EXECUTE FUNCTION reject_duplicate_audit();",
    );
    try {
      expect((await create(second)).statusCode).toBe(500);
      const rows =
        await fixture.client`SELECT id,review_flag FROM occurrences WHERE student_id=${studentId}`;
      expect(rows).toEqual([{ id: first.id, review_flag: "none" }]);
      expect(
        await fixture.client`SELECT id FROM audit_log WHERE entity_id=${second.id}`,
      ).toHaveLength(0);
    } finally {
      await fixture.client.unsafe(
        "DROP TRIGGER reject_duplicate_audit ON audit_log; DROP FUNCTION reject_duplicate_audit();",
      );
    }
  });
});
