import {
  dashboardListQuerySchema,
  dashboardPageSchema,
  dashboardSettingsSchema,
  occurrenceIdSchema,
  statisticsQuerySchema,
} from "@coordenafacil/shared";
import type { FastifyInstance } from "fastify";
import type { Database } from "../../db/connection.ts";
import { authenticatedUser, requirePermission } from "../../policies/index.ts";
import { DashboardService } from "./service.ts";

export const dashboardRoutes = [
  { method: "GET", url: "/api/dashboard", action: "dashboard.view" },
  { method: "GET", url: "/api/dashboard/list", action: "dashboard.view" },
  { method: "POST", url: "/api/dashboard/settings", action: "settings.manage" },
  { method: "GET", url: "/api/students/:id/timeline", action: "dashboard.view" },
  { method: "GET", url: "/api/dashboard/statistics", action: "dashboard.view" },
  { method: "GET", url: "/api/notices", action: "occurrence.view" },
] as const;
export function registerDashboardRoutes(app: FastifyInstance, db: Database, now: () => Date) {
  const service = new DashboardService(db, now);
  const access = { preHandler: requirePermission("dashboard.view") };
  app.get("/api/dashboard", access, (req) => service.summary(authenticatedUser(req)));
  app.get("/api/dashboard/statistics", access, (req) =>
    service.statistics(authenticatedUser(req), statisticsQuerySchema.parse(req.query)),
  );
  app.get("/api/notices", { preHandler: requirePermission("occurrence.view") }, (req) =>
    service.notices(authenticatedUser(req), dashboardPageSchema.parse(req.query).page),
  );
  app.get("/api/dashboard/list", access, (req) => {
    const { kind, page } = dashboardListQuerySchema.parse(req.query);
    return service.list(authenticatedUser(req), kind, page);
  });
  app.post("/api/dashboard/settings", { preHandler: requirePermission("settings.manage") }, (req) =>
    service.configure(authenticatedUser(req), dashboardSettingsSchema.parse(req.body)),
  );
  app.get("/api/students/:id/timeline", access, (req) =>
    service.timeline(
      authenticatedUser(req),
      occurrenceIdSchema.parse(req.params).id,
      dashboardPageSchema.parse(req.query).page,
    ),
  );
}
