import { createHash, createHmac, randomBytes } from "node:crypto";
import { publicUserSchema } from "@coordenafacil/shared";
import { and, eq, gt, sql } from "drizzle-orm";
import { logAudit } from "../audit/index.ts";
import type { Database } from "../db/connection.ts";
import { loginThrottles, sessions, users } from "../db/schema.ts";
import { ApiError } from "../errors.ts";
import { hashPassword, verifyPassword } from "./password.ts";
import type { AuthSession } from "./types.ts";

export const sessionLimits = { absoluteMs: 12 * 60 * 60 * 1000, idleMs: 2 * 60 * 60 * 1000 };
export const loginLimits = { failures: 5, waitMs: 15 * 60 * 1000 };
const digest = (value: string) => createHash("sha256").update(value).digest("hex");
export const csrfToken = (token: string) => digest(`csrf:${token}`);
type Executor = Parameters<Parameters<Database["transaction"]>[0]>[0];
const safeUser = (row: typeof users.$inferSelect) =>
  publicUserSchema.parse({
    id: row.id,
    name: row.name,
    email: row.email,
    role: row.role,
    mustChangePassword: row.mustChangePassword,
  });
export class AuthService {
  private dummyHash = hashPassword("Dummy-credential-2026!");
  db: Database;
  private secret: string;
  now: () => Date;
  constructor(db: Database, secret: string, now = () => new Date()) {
    this.db = db;
    this.secret = secret;
    this.now = now;
  }

  private async createSession(tx: Executor, user: typeof users.$inferSelect): Promise<AuthSession> {
    const token = randomBytes(32).toString("base64url");
    const now = this.now();
    const expiresAt = new Date(now.getTime() + sessionLimits.absoluteMs);
    const id = digest(token);
    await tx.insert(sessions).values({ id, userId: user.id, expiresAt, lastSeenAt: now });
    return { id, token, user: safeUser(user), expiresAt, lastSeenAt: now };
  }

  async login(email: string, password: string, ip: string) {
    const key = createHmac("sha256", this.secret)
      .update(JSON.stringify([email, ip]))
      .digest("hex");
    const result = await this.db.transaction(async (tx) => {
      await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtext(${key}))`);
      const now = this.now();
      const [attempt] = await tx.select().from(loginThrottles).where(eq(loginThrottles.key, key));
      const [user] = await tx
        .select()
        .from(users)
        .where(sql`lower(${users.email})=${email}`)
        .for("update");
      const valid = await verifyPassword(user?.passwordHash ?? (await this.dummyHash), password);
      const blocked = attempt?.blockedUntil && attempt.blockedUntil > now;
      if (!user?.active || !valid || blocked) {
        const failures = (attempt?.failures ?? 0) + (blocked ? 0 : 1);
        const blockedUntil = blocked
          ? attempt?.blockedUntil
          : failures >= loginLimits.failures
            ? new Date(
                now.getTime() +
                  Math.min(
                    24 * 60 * 60 * 1000,
                    loginLimits.waitMs * 2 ** Math.min(failures - loginLimits.failures, 7),
                  ),
              )
            : null;
        await tx
          .insert(loginThrottles)
          .values({ key, failures, blockedUntil: blockedUntil ?? null })
          .onConflictDoUpdate({
            target: loginThrottles.key,
            set: { failures, blockedUntil: blockedUntil ?? null },
          });
        await logAudit(tx, {
          actor: null,
          action: "auth.login_failed",
          entity: "auth",
          meta: { reason: blocked ? "blocked" : "invalid_credentials" },
        });
        return null;
      }
      await tx.delete(loginThrottles).where(eq(loginThrottles.key, key));
      await tx.update(users).set({ lastLoginAt: now, updatedAt: now }).where(eq(users.id, user.id));
      const session = await this.createSession(tx, user);
      await logAudit(tx, {
        actor: user.id,
        action: "auth.login",
        entity: "auth",
        entityId: user.id,
      });
      return session;
    });
    if (!result) throw new ApiError(401, "INVALID_CREDENTIALS");
    return result;
  }

  async authenticate(token: string | undefined): Promise<AuthSession | null> {
    if (!token || !/^[\w-]{43}$/.test(token)) return null;
    return this.db.transaction(async (tx) => {
      const now = this.now();
      const id = digest(token);
      const [row] = await tx
        .select({ session: sessions, user: users })
        .from(sessions)
        .innerJoin(users, eq(sessions.userId, users.id))
        .where(
          and(
            eq(sessions.id, id),
            eq(users.active, true),
            gt(sessions.expiresAt, now),
            gt(sessions.lastSeenAt, new Date(now.getTime() - sessionLimits.idleMs)),
          ),
        );
      if (!row) return null;
      const touched = await tx
        .update(sessions)
        .set({ lastSeenAt: now })
        .where(
          and(
            eq(sessions.id, id),
            gt(sessions.expiresAt, now),
            gt(sessions.lastSeenAt, new Date(now.getTime() - sessionLimits.idleMs)),
          ),
        )
        .returning({ id: sessions.id });
      if (!touched.length) return null;
      return {
        id,
        token,
        user: safeUser(row.user),
        expiresAt: row.session.expiresAt,
        lastSeenAt: now,
      };
    });
  }

  async logout(session: AuthSession) {
    await this.db.transaction(async (tx) => {
      await tx.delete(sessions).where(eq(sessions.id, session.id));
      await logAudit(tx, {
        actor: session.user.id,
        action: "auth.logout",
        entity: "auth",
        entityId: session.user.id,
      });
    });
  }

  async changePassword(session: AuthSession, current: string, next: string) {
    const passwordHash = await hashPassword(next);
    return this.db.transaction(async (tx) => {
      const [user] = await tx
        .select()
        .from(users)
        .where(eq(users.id, session.user.id))
        .for("update");
      if (!user?.active || !(await verifyPassword(user.passwordHash, current)))
        throw new ApiError(401, "INVALID_CREDENTIALS");
      if (await verifyPassword(user.passwordHash, next))
        throw new ApiError(400, "PASSWORD_UNCHANGED");
      const [changed] = await tx
        .update(users)
        .set({ passwordHash, mustChangePassword: false, updatedAt: this.now() })
        .where(eq(users.id, user.id))
        .returning();
      if (!changed) throw new ApiError(401, "UNAUTHENTICATED");
      await tx.delete(sessions).where(eq(sessions.userId, user.id));
      const replacement = await this.createSession(tx, changed);
      await logAudit(tx, {
        actor: user.id,
        action: "auth.password_change",
        entity: "auth",
        entityId: user.id,
      });
      return replacement;
    });
  }
}
