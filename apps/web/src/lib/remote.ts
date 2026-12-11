import { useCallback, useEffect, useState } from "react";
import type { z } from "zod";
import { offline } from "../offline/runtime.ts";
import { useOffline } from "../offline/use-offline.ts";
import { codeOf, http } from "./http.ts";
export function useRemote<T>(path: string, schema: z.ZodType<T>) {
  const { ready } = useOffline();
  const [version, setVersion] = useState(0);
  const [result, setResult] = useState<{
    path: string;
    version: number;
    data?: T;
    error?: string;
  }>();
  const refresh = useCallback(() => setVersion((v) => v + 1), []);
  useEffect(() => {
    // Re-read registration references once IndexedDB has finished preparing them.
    if (!ready && !navigator.onLine) {
      setResult({ path, version, error: "OFFLINE_NOT_READY" });
      return;
    }
    const controller = new AbortController();
    const request = [
      "/api/students/lookup",
      "/api/occurrences/options",
      "/api/certificates/options",
    ].includes(path)
      ? offline.request.bind(offline)
      : http;
    request(path, schema, undefined, controller.signal)
      .then((data) => {
        if (!controller.signal.aborted) setResult({ path, version, data });
      })
      .catch((error) => {
        if (!controller.signal.aborted) setResult({ path, version, error: codeOf(error) });
      });
    return () => controller.abort();
  }, [path, schema, version, ready]);
  useEffect(() => {
    window.addEventListener("online", refresh);
    return () => window.removeEventListener("online", refresh);
  }, [refresh]);
  // Full records stay in the mounted page; only the explicit registration references use IndexedDB.
  return {
    data: result?.path === path ? result.data : undefined,
    error: result?.path === path ? result.error : undefined,
    refresh,
    pending: result?.path !== path || result.version !== version,
  };
}
