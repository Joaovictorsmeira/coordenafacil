import type { PublicUser } from "@coordenafacil/shared";
export type AuthSession = {
  id: string;
  token: string;
  user: PublicUser;
  expiresAt: Date;
  lastSeenAt: Date;
};
declare module "fastify" {
  interface FastifyRequest {
    auth: AuthSession | null;
  }
}
