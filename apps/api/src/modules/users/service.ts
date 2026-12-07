import { publicUserSchema, type Role } from "@coordenafacil/shared";
import { eq } from "drizzle-orm";
import { logAudit } from "../../audit/index.ts";
import { hashPassword, provisionalPassword } from "../../auth/password.ts";
import type { Database } from "../../db/connection.ts";
import { sessions, users } from "../../db/schema.ts";
import { ApiError } from "../../errors.ts";

const publicColumns = {
  id: users.id,
  name: users.name,
  email: users.email,
  role: users.role,
  mustChangePassword: users.mustChangePassword,
};
export class UserService {
  private db: Database;
  constructor(db: Database) {
    this.db = db;
  }
  async list(actor: string) {
    return this.db.transaction(async (tx) => {
      const rows = await tx
        .select({ ...publicColumns, active: users.active })
        .from(users)
        .orderBy(users.createdAt);
      await logAudit(tx, { actor, action: "user.list", entity: "user" });
      return rows.map(({ active, ...row }) => ({ ...publicUserSchema.parse(row), active }));
    });
  }
  async create(
    actor: string | null,
    input: { name: string; email: string; role: Role },
    firstAdmin = false,
  ) {
    const temporaryPassword = provisionalPassword();
    const passwordHash = await hashPassword(temporaryPassword);
    const user = await this.db.transaction(async (tx) => {
      if (firstAdmin) {
        await tx.execute("SELECT pg_advisory_xact_lock(48132603)");
        const existing = await tx
          .select({ id: users.id })
          .from(users)
          .where(eq(users.role, "direction"))
          .limit(1);
        if (existing.length) throw new ApiError(409, "ADMIN_EXISTS");
      }
      const [created] = await tx
        .insert(users)
        .values({ ...input, passwordHash, mustChangePassword: true })
        .onConflictDoNothing()
        .returning(publicColumns);
      if (!created) throw new ApiError(409, "USER_CONFLICT");
      await logAudit(tx, { actor, action: "user.create", entity: "user", entityId: created.id });
      return publicUserSchema.parse(created);
    });
    return { user, temporaryPassword };
  }
  async deactivate(actor: string, id: string) {
    await this.db.transaction(async (tx) => {
      const [user] = await tx
        .update(users)
        .set({ active: false, updatedAt: new Date() })
        .where(eq(users.id, id))
        .returning({ id: users.id });
      if (!user) throw new ApiError(404, "USER_NOT_FOUND");
      await tx.delete(sessions).where(eq(sessions.userId, id));
      await logAudit(tx, { actor, action: "user.deactivate", entity: "user", entityId: id });
    });
  }
  async resetPassword(actor: string, id: string) {
    const temporaryPassword = provisionalPassword();
    const passwordHash = await hashPassword(temporaryPassword);
    await this.db.transaction(async (tx) => {
      const [user] = await tx
        .update(users)
        .set({ passwordHash, mustChangePassword: true, updatedAt: new Date() })
        .where(eq(users.id, id))
        .returning({ id: users.id });
      if (!user) throw new ApiError(404, "USER_NOT_FOUND");
      await tx.delete(sessions).where(eq(sessions.userId, id));
      await logAudit(tx, { actor, action: "user.password_reset", entity: "user", entityId: id });
    });
    return { temporaryPassword };
  }
}
