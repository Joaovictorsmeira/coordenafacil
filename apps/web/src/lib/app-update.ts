let apply: (() => Promise<void>) | undefined;
const listeners = new Set<() => void>();
export const appUpdates = {
  available: () => !!apply,
  subscribe(listener: () => void) {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },
  offer(handler: () => Promise<void>) {
    apply = handler;
    for (const listener of listeners) listener();
  },
  async apply() {
    await apply?.();
  },
};
