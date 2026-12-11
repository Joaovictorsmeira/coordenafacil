import { useSyncExternalStore } from "react";
import { offline } from "./runtime.ts";

export function useOffline() {
  return useSyncExternalStore(offline.subscribe, offline.snapshot);
}
