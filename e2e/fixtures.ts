import { createHash } from "node:crypto";
import { test as base } from "@playwright/test";

export const test = base.extend({
  extraHTTPHeaders: async ({ extraHTTPHeaders }, use, info) => {
    const hash = createHash("sha256").update(info.testId).digest("hex");
    const address = `2001:db8:${hash.slice(0, 4)}:${hash.slice(4, 8)}:${hash.slice(8, 12)}:${hash.slice(12, 16)}::1`;
    await use({
      ...extraHTTPHeaders,
      // Local cases represent separate clients; published checks keep the real proxy headers.
      ...(!process.env.E2E_BASE_URL ? { "x-forwarded-for": address } : {}),
    });
  },
});
