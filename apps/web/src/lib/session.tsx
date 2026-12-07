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
import { http, onExpired, type Session, sessionSchema, setSessionToken } from "./http.ts";

type SessionContextValue = {
  session: Session | null;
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
  const [session, setSession] = useState<Session | null>(null);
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
  }, []);
  useEffect(() => {
    const controller = new AbortController();
    onExpired(() => {
      if (latest.current) setExpired(true);
    });
    http("/api/auth/me", sessionSchema, undefined, controller.signal)
      .then(accept)
      .catch(() => {})
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => {
      controller.abort();
      clearInterval(timer);
      onExpired(() => {});
    };
  }, [accept]);
  const absolute = session ? Date.parse(session.expiresAt) : Infinity;
  const deadline = session ? Math.min(absolute, Date.parse(session.idleExpiresAt)) : Infinity;
  useEffect(() => {
    if (session && now >= deadline) setExpired(true);
  }, [now, deadline, session]);
  async function logout() {
    await http("/api/auth/logout", z.undefined(), {});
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
