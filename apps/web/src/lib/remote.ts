import { useCallback, useEffect, useState } from "react";
import type { z } from "zod";
import { codeOf, http } from "./http.ts";
export function useRemote<T>(path: string, schema: z.ZodType<T>) {
  const [version, setVersion] = useState(0);
  const [result, setResult] = useState<{
    path: string;
    version: number;
    data?: T;
    error?: string;
  }>();
  const refresh = useCallback(() => setVersion((v) => v + 1), []);
  useEffect(() => {
    const controller = new AbortController();
    http(path, schema, undefined, controller.signal)
      .then((data) => {
        if (!controller.signal.aborted) setResult({ path, version, data });
      })
      .catch((error) => {
        if (!controller.signal.aborted) setResult({ path, version, error: codeOf(error) });
      });
    return () => controller.abort();
  }, [path, schema, version]);
  // Sensitive responses live only in the mounted, account-keyed page.
  return {
    data: result?.path === path ? result.data : undefined,
    error: result?.path === path ? result.error : undefined,
    refresh,
    pending: result?.path !== path || result.version !== version,
  };
}
