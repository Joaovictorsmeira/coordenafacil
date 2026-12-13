import { type Action, healthSchema, permissionMatrix, type Role } from "@coordenafacil/shared";
import { useQuery } from "@tanstack/react-query";
import { type ReactNode, useEffect, useLayoutEffect, useRef, useState } from "react";
import { Navigate, Outlet, Route, Routes, useLocation, useParams } from "react-router-dom";
import { GuestHeader, PageShell, SiteFooter } from "./components/page-shell.tsx";
import { Alert, Button } from "./components/ui.tsx";
import { Home } from "./home.tsx";
import { environmentSchema, http } from "./lib/http.ts";
import { SessionProvider, useSession } from "./lib/session.tsx";
import { StudentFiltersProvider } from "./lib/student-filters.tsx";
import { offline } from "./offline/runtime.ts";
import { useOffline } from "./offline/use-offline.ts";
import { CertificateDetailPage, CertificatesPage } from "./pages/certificates.tsx";
import { ChangePasswordPage } from "./pages/change-password.tsx";
import { ClassesPage } from "./pages/classes.tsx";
import { DashboardListPage, DashboardPage, StudentTimelinePage } from "./pages/dashboard.tsx";
import { DocumentSettingsPage } from "./pages/document-settings.tsx";
import { DocumentsPage, IssueDocumentPage, VerifyDocumentPage } from "./pages/documents.tsx";
import { EditOccurrencePage } from "./pages/edit-occurrence.tsx";
import { ImportStudentsPage } from "./pages/import-students.tsx";
import { LoginForm, LoginPage } from "./pages/login.tsx";
import { OccurrenceDetailPage } from "./pages/occurrence-detail.tsx";
import { OccurrenceListPage } from "./pages/occurrence-list.tsx";
import {
  AuditPage,
  MetricsPage,
  OperationsPage,
  PrivacyNoticePage,
  RetentionPage,
} from "./pages/operations.tsx";
import { RegisterCertificatePage } from "./pages/register-certificate.tsx";
import { RegisterOccurrencePage } from "./pages/register-occurrence.tsx";
import { NoticesPage, StatisticsPage } from "./pages/school-insights.tsx";
import { StatusPage } from "./pages/status.tsx";
import { StudentDetailPage } from "./pages/student-detail.tsx";
import { NewStudentPage, StudentsPage } from "./pages/students.tsx";
import { ptBR } from "./strings/pt-BR.ts";

function DashboardListRoute() {
  const { kind } = useParams();
  return <DashboardListPage key={kind} />;
}
function StudentTimelineRoute() {
  const { id } = useParams();
  return <StudentTimelinePage key={id} />;
}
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
function ReadyApp({ demo }: { demo: boolean }) {
  const { loading, session } = useSession(),
    location = useLocation();
  useLayoutEffect(() => {
    if (loading || (!session && location.pathname !== "/entrar")) return;
    const heading = document.querySelector<HTMLElement>("main h1");
    if (heading) {
      heading.tabIndex = -1;
      heading.focus();
    }
  }, [loading, location.pathname, session]);
  return (
    <PageShell demo={demo}>
      {loading ? (
        <p role="status">{ptBR.connecting}</p>
      ) : (
        <>
          <StudentFiltersProvider
            key={`${session?.user.id ?? "guest"}:${session?.user.role ?? ""}`}
          >
            <Routes>
              <Route path="/entrar" element={<LoginRoute />} />
              <Route path="/verify/:code" element={<VerifyDocumentPage />} />
              <Route path="/privacidade" element={<PrivacyNoticePage />} />
              <Route element={<Protected />}>
                <Route
                  path="/administracao"
                  element={
                    <Protected action="audit.view">
                      <OperationsPage />
                    </Protected>
                  }
                />
                <Route
                  path="/administracao/auditoria"
                  element={
                    <Protected action="audit.view">
                      <AuditPage />
                    </Protected>
                  }
                />
                <Route
                  path="/administracao/metricas"
                  element={
                    <Protected action="metrics.export">
                      <MetricsPage />
                    </Protected>
                  }
                />
                <Route
                  path="/administracao/retencao"
                  element={
                    <Protected action="student.anonymize">
                      <RetentionPage />
                    </Protected>
                  }
                />
                <Route
                  path="/atestados"
                  element={
                    <Protected action="certificate.manage">
                      <CertificatesPage />
                    </Protected>
                  }
                />
                <Route
                  path="/atestados/novo"
                  element={
                    <Protected action="certificate.manage">
                      <RegisterCertificatePage />
                    </Protected>
                  }
                />
                <Route
                  path="/atestados/:id"
                  element={
                    <Protected action="certificate.manage">
                      <CertificateDetailPage />
                    </Protected>
                  }
                />
                <Route
                  path="/documentos"
                  element={
                    <Protected action="document.declaration">
                      <DocumentsPage />
                    </Protected>
                  }
                />
                <Route
                  path="/documentos/novo"
                  element={
                    <Protected action="document.declaration">
                      <IssueDocumentPage key="new-document" />
                    </Protected>
                  }
                />
                <Route
                  path="/documentos/ocorrencia/:occurrenceId"
                  element={
                    <Protected action="document.occurrence">
                      <IssueDocumentPage key="report" />
                    </Protected>
                  }
                />
                <Route
                  path="/documentos/escola"
                  element={
                    <Protected action="settings.manage">
                      <DocumentSettingsPage />
                    </Protected>
                  }
                />
                <Route path="/" element={<Home />} />
                <Route
                  path="/avisos"
                  element={
                    <Protected action="occurrence.view">
                      <NoticesPage />
                    </Protected>
                  }
                />
                <Route
                  path="/painel/estatisticas"
                  element={
                    <Protected action="dashboard.view">
                      <StatisticsPage />
                    </Protected>
                  }
                />
                <Route
                  path="/painel"
                  element={
                    <Protected action="dashboard.view">
                      <DashboardPage />
                    </Protected>
                  }
                />
                <Route
                  path="/painel/:kind"
                  element={
                    <Protected action="dashboard.view">
                      <DashboardListRoute />
                    </Protected>
                  }
                />
                <Route path="/trocar-senha" element={<ChangePasswordPage />} />
                <Route path="/sem-permissao" element={<StatusPage denied />} />
                <Route
                  path="/alunos"
                  element={
                    <Protected action="student.view">
                      <StudentsPage />
                    </Protected>
                  }
                />
                <Route
                  path="/alunos/novo"
                  element={
                    <Protected action="student.manage">
                      <NewStudentPage />
                    </Protected>
                  }
                />
                <Route
                  path="/alunos/importar"
                  element={
                    <Protected action="student.manage">
                      <ImportStudentsPage />
                    </Protected>
                  }
                />
                <Route
                  path="/alunos/:id"
                  element={
                    <Protected action="student.view">
                      <StudentDetailPage key="view" />
                    </Protected>
                  }
                />
                <Route
                  path="/alunos/:id/editar"
                  element={
                    <Protected action="student.manage">
                      <StudentDetailPage key="edit" initialEdit />
                    </Protected>
                  }
                />
                <Route
                  path="/turmas"
                  element={
                    <Protected action="student.manage">
                      <ClassesPage />
                    </Protected>
                  }
                />
                <Route
                  path="/ocorrencias/nova"
                  element={
                    <Protected action="occurrence.create">
                      <RegisterOccurrencePage />
                    </Protected>
                  }
                />
                <Route
                  path="/ocorrencias"
                  element={
                    <Protected action="occurrence.view">
                      <OccurrenceListPage key="list" />
                    </Protected>
                  }
                />
                <Route
                  path="/meus-retornos"
                  element={
                    <Protected action="occurrence.manage">
                      <OccurrenceListPage key="returns" returns />
                    </Protected>
                  }
                />
                <Route
                  path="/ocorrencias/:id"
                  element={
                    <Protected action="occurrence.view">
                      <OccurrenceDetailPage />
                    </Protected>
                  }
                />
                <Route
                  path="/ocorrencias/:id/corrigir"
                  element={
                    <Protected action="occurrence.edit">
                      <EditOccurrencePage />
                    </Protected>
                  }
                />
                <Route
                  path="/ocorrencias/:id/acompanhar"
                  element={
                    <Protected action="occurrence.manage">
                      <OccurrenceDetailPage view="follow-up" />
                    </Protected>
                  }
                />
                <Route
                  path="/ocorrencias/:id/historico"
                  element={
                    <Protected action="occurrence.view">
                      <OccurrenceDetailPage view="history" />
                    </Protected>
                  }
                />
                <Route
                  path="/alunos/:id/historico"
                  element={
                    <Protected action="dashboard.view">
                      <StudentTimelineRoute />
                    </Protected>
                  }
                />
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
          </StudentFiltersProvider>
          <SessionOverlay />
        </>
      )}
    </PageShell>
  );
}
export function App() {
  const connection = useOffline();
  const [opened, setOpened] = useState(() => !navigator.onLine);
  useEffect(() => {
    let active = true;
    void offline.restore().then((identity) => {
      if (identity && active) setOpened(true);
    });
    return () => {
      active = false;
    };
  }, []);
  const startup = useQuery({
    enabled: !opened,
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
  useEffect(() => {
    if (startup.isSuccess || !connection.online) setOpened(true);
  }, [startup.isSuccess, connection.online]);
  const demo =
    startup.data?.environment === "demo" ||
    (!startup.data && document.documentElement.dataset.appEnv === "demo");
  return (
    <div className="application">
      {startup.isSuccess || opened ? (
        <SessionProvider>
          <ReadyApp demo={demo} />
        </SessionProvider>
      ) : (
        <>
          <GuestHeader />
          <main className="content waking-page">
            <span className="book" aria-hidden="true" />
            <h1>{ptBR.wakingTitle}</h1>
            <Alert>{ptBR.waking}</Alert>
            <progress aria-label={ptBR.connecting} />
            <Button variant="secondary" onClick={() => startup.refetch()}>
              {ptBR.retry}
            </Button>
          </main>
          <SiteFooter demo={demo} />
        </>
      )}
    </div>
  );
}
