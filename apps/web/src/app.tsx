import { type Action, healthSchema, permissionMatrix, type Role } from "@coordenafacil/shared";
import { useQuery } from "@tanstack/react-query";
import { type ReactNode, useEffect, useRef } from "react";
import { Navigate, Outlet, Route, Routes, useLocation } from "react-router-dom";
import { PageShell } from "./components/page-shell.tsx";
import { Alert, Button } from "./components/ui.tsx";
import { Home } from "./home.tsx";
import { environmentSchema, http } from "./lib/http.ts";
import { SessionProvider, useSession } from "./lib/session.tsx";
import { ChangePasswordPage } from "./pages/change-password.tsx";
import { LoginForm, LoginPage } from "./pages/login.tsx";
import { StatusPage } from "./pages/status.tsx";
import { ptBR } from "./strings/pt-BR.ts";

function SessionOverlay() {
  const { expired, accept, absoluteExpired, session } = useSession();
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (expired && !dialog.current?.open) dialog.current?.showModal();
    if (!expired && dialog.current?.open) dialog.current.close();
  }, [expired]);
  if (!expired || !session) return null;
  return (
    <dialog
      ref={dialog}
      aria-labelledby="session-title"
      onCancel={(event) => event.preventDefault()}
    >
      <h2 id="session-title">{ptBR.loginAgain}</h2>
      <p>{absoluteExpired ? ptBR.sessionExpiredAbsolute : ptBR.sessionExpired}</p>
      <LoginForm onSuccess={accept} />
    </dialog>
  );
}
function Protected({ children, action }: { children?: ReactNode; action?: Action }) {
  const { session } = useSession();
  const location = useLocation();
  if (!session) return <Navigate to="/entrar" replace />;
  if (session.user.mustChangePassword && location.pathname !== "/trocar-senha")
    return <Navigate to="/trocar-senha" replace />;
  if (action && !(permissionMatrix[action] as readonly Role[]).includes(session.user.role))
    return <StatusPage denied />;
  return <div key={session.user.id}>{children ?? <Outlet />}</div>;
}
function LoginRoute() {
  const { session } = useSession();
  if (session)
    return <Navigate to={session.user.mustChangePassword ? "/trocar-senha" : "/"} replace />;
  return <LoginPage />;
}
function ReadyApp() {
  const { loading, session } = useSession(),
    location = useLocation();
  useEffect(() => {
    if (loading || (!session && location.pathname !== "/entrar")) return;
    const timer = requestAnimationFrame(() => {
      const heading = document.querySelector<HTMLElement>("main h1");
      if (heading) {
        heading.tabIndex = -1;
        heading.focus();
      }
    });
    return () => cancelAnimationFrame(timer);
  }, [loading, location.pathname, session]);
  return (
    <PageShell>
      {loading ? (
        <p role="status">{ptBR.connecting}</p>
      ) : (
        <>
          <Routes>
            <Route path="/entrar" element={<LoginRoute />} />
            <Route element={<Protected />}>
              <Route path="/" element={<Home />} />
              <Route path="/trocar-senha" element={<ChangePasswordPage />} />
              <Route path="/sem-permissao" element={<StatusPage denied />} />
              <Route
                path="/usuarios"
                element={
                  <Protected action="user.manage">
                    <StatusPage />
                  </Protected>
                }
              />
              <Route path="*" element={<StatusPage />} />
            </Route>
          </Routes>
          <SessionOverlay />
        </>
      )}
    </PageShell>
  );
}
export function App() {
  const startup = useQuery({
    queryKey: ["startup"],
    queryFn: async () => {
      await http("/health", healthSchema, undefined, AbortSignal.timeout(5000));
      return http("/api/public/config", environmentSchema, undefined, AbortSignal.timeout(5000));
    },
    retry: true,
    retryDelay: 1500,
    staleTime: Infinity,
    refetchOnWindowFocus: false,
  });
  const demo =
    startup.data?.environment === "demo" ||
    (!startup.data && document.documentElement.dataset.appEnv === "demo");
  return (
    <>
      {demo && <aside className="demo-notice">{ptBR.demoNotice}</aside>}
      {startup.isSuccess ? (
        <SessionProvider>
          <ReadyApp />
        </SessionProvider>
      ) : (
        <main className="content waking-page">
          <span className="book" aria-hidden="true" />
          <h1>{ptBR.wakingTitle}</h1>
          <Alert>{ptBR.waking}</Alert>
          <progress aria-label={ptBR.connecting} />
          <Button variant="secondary" onClick={() => startup.refetch()}>
            {ptBR.retry}
          </Button>
        </main>
      )}
    </>
  );
}
