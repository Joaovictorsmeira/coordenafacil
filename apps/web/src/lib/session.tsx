import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import { z } from "zod";
import { type OfflineIdentity, offlineIdentitySchema } from "../offline/database.ts";
import { logoutPendingKey, offline, preference, savePreference } from "../offline/runtime.ts";
import { codeOf, http, onExpired, type Session, sessionSchema, setSessionToken } from "./http.ts";

type VisibleSession = OfflineIdentity & { csrfToken: string };
const identity = (value: Session): OfflineIdentity => {
  const { email: _email, ...user } = value.user;
  return offlineIdentitySchema.parse({
    user,
    expiresAt: value.expiresAt,
    idleExpiresAt: value.idleExpiresAt,
  });
};

type SessionContextValue = {
  session: VisibleSession | null;
  loading: boolean;
  expired: boolean;
  warning: boolean;
  absoluteExpired: boolean;
  accept: (session: Session) => void;
  logout: () => Promise<void>;
  resume: () => Promise<void>;
};
const SessionContext = createContext<SessionContextValue | null>(null);
export function SessionProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<VisibleSession | null>(null);
  const latest = useRef(session);
  latest.current = session;
  const [loading, setLoading] = useState(true),
    [expired, setExpired] = useState(false),
    [now, setNow] = useState(Date.now());
  const accept = useCallback((value: Session) => {
    setSessionToken(value.csrfToken);
    setSession(value);
    setExpired(false);
    setNow(Date.now());
    void offline.activate(identity(value));
  }, []);
  useEffect(() => {
    const controller = new AbortController();
    onExpired(() => {
      if (latest.current) setExpired(true);
    });
    offline.verified = (value) => {
      setSessionToken(value.csrfToken);
      setSession(value);
      setExpired(false);
      setNow(Date.now());
    };
    offline.invalidated = () => {
      setSession(null);
      setSessionToken("login");
    };
    async function load() {
      try {
        const value = await http(
          "/api/auth/me",
          sessionSchema,
          undefined,
          AbortSignal.any([controller.signal, AbortSignal.timeout(15000)]),
        );
        if (controller.signal.aborted) return;
        if (preference(logoutPendingKey)) {
          setSessionToken(value.csrfToken);
          await http("/api/auth/logout", z.undefined(), {});
          savePreference(logoutPendingKey, false);
          return;
        }
        accept(value);
      } catch (error) {
        const code =
          error instanceof DOMException && error.name === "TimeoutError"
            ? "NETWORK"
            : codeOf(error);
        if (code === "UNAUTHENTICATED") savePreference(logoutPendingKey, false);
        if (code !== "NETWORK" || controller.signal.aborted) return;
        const saved = await offline.restore();
        if (saved && !controller.signal.aborted) {
          setSession({ ...saved, csrfToken: "login" });
          void offline.activate(saved);
        }
      }
    }
    void load().finally(() => {
      if (!controller.signal.aborted) setLoading(false);
    });
    const finishLogout = () => {
      if (preference(logoutPendingKey) && !latest.current) void load();
    };
    window.addEventListener("online", finishLogout);
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => {
      controller.abort();
      clearInterval(timer);
      window.removeEventListener("online", finishLogout);
      onExpired(() => {});
      offline.verified = () => {};
      offline.invalidated = () => {};
    };
  }, [accept]);
  const absolute = session ? Date.parse(session.expiresAt) : Infinity;
  const deadline = session ? Math.min(absolute, Date.parse(session.idleExpiresAt)) : Infinity;
  useEffect(() => {
    if (session && now >= deadline) setExpired(true);
  }, [now, deadline, session]);
  async function logout() {
    savePreference(logoutPendingKey, true);
    await offline.clear();
    try {
      await http("/api/auth/logout", z.undefined(), {});
      savePreference(logoutPendingKey, false);
    } catch (error) {
      if (codeOf(error) === "UNAUTHENTICATED") savePreference(logoutPendingKey, false);
    }
    setSession(null);
    setSessionToken("login");
    setExpired(false);
  }
  async function resume() {
    accept(await http("/api/auth/me", sessionSchema));
  }
  return (
    <SessionContext
      value={{
        session,
        loading,
        expired,
        warning: !!session && !expired && deadline - now <= 60000,
        absoluteExpired: now >= absolute,
        accept,
        logout,
        resume,
      }}
    >
      {children}
    </SessionContext>
  );
}
export function useSession() {
  const context = useContext(SessionContext);
  if (!context) throw new Error("Missing session provider");
  return context;
}
