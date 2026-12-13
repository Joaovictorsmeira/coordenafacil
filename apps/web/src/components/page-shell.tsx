import { type ReactNode, useEffect, useState } from "react";
import { Link, NavLink } from "react-router-dom";
import { codeOf } from "../lib/http.ts";
import { useSession } from "../lib/session.tsx";
import { OfflineNotice } from "../offline/notice.tsx";
import { offline } from "../offline/runtime.ts";
import { errorMessage, ptBR } from "../strings/pt-BR.ts";
import { ContextHelp } from "./context-help.tsx";
import { Alert, Button, ConfirmDialog } from "./ui.tsx";

export function FontControls() {
  const [size, setSize] = useState(() => {
    try {
      const saved = Number(localStorage.getItem("coordenafacil-font"));
      return [100, 125, 150, 175, 200].includes(saved) ? saved : 100;
    } catch {
      return 100;
    }
  });
  useEffect(() => {
    document.documentElement.style.fontSize = `${(18 * size) / 100}px`;
    try {
      localStorage.setItem("coordenafacil-font", String(size));
    } catch {}
  }, [size]);
  return (
    <fieldset className="font-controls">
      <legend className="sr-only">{ptBR.textSize}</legend>
      <Button
        variant="quiet"
        aria-label={ptBR.smallerLabel}
        disabled={size === 100}
        onClick={() => setSize((value) => Math.max(100, value - 25))}
      >
        {ptBR.smaller}
      </Button>
      <Button
        variant="quiet"
        aria-label={ptBR.largerLabel}
        disabled={size === 200}
        onClick={() => setSize((value) => Math.min(200, value + 25))}
      >
        {ptBR.larger}
      </Button>
    </fieldset>
  );
}
export function SiteFooter({ demo = false }: { demo?: boolean }) {
  return (
    <footer className="site-footer">
      <div className="footer-content">
        <div>
          <strong>{ptBR.appName}</strong>
          <p>{ptBR.appDescription}</p>
        </div>
        <a className="text-link" href="/privacidade">
          {ptBR.operations.privacy}
        </a>
        {demo && <p className="test-label">{ptBR.demoNotice}</p>}
      </div>
    </footer>
  );
}
export function PageShell({ children, demo = false }: { children: ReactNode; demo?: boolean }) {
  const { session, logout, warning, resume } = useSession();
  const [error, setError] = useState(""),
    [confirmLeave, setConfirmLeave] = useState(false);
  async function leave(confirmed = false) {
    try {
      if (!confirmed && (await offline.pendingCount()) > 0) {
        setConfirmLeave(true);
        return;
      }
      await logout();
      setConfirmLeave(false);
    } catch (reason) {
      setError(errorMessage(codeOf(reason)));
    }
  }
  async function renew() {
    try {
      await resume();
    } catch (reason) {
      setError(errorMessage(codeOf(reason)));
    }
  }
  return (
    <>
      <a className="skip-link" href="#main-content">
        {ptBR.skipToMain}
      </a>
      <header className="identity-bar">
        <div className="header-content">
          <Link className="brand" to="/">
            <span className="book" aria-hidden="true" />
            {ptBR.appName}
          </Link>
          <div className="account-tools">
            {session && (
              <>
                <span className="signed-in">{session.user.name}</span>
                <Button variant="quiet" onClick={() => void leave()}>
                  {ptBR.logout}
                </Button>
              </>
            )}
            <FontControls />
          </div>
        </div>
      </header>
      <nav className="topbar" aria-label={ptBR.home}>
        <div className="nav-content">
          <NavLink className="home-link" end to="/">
            {ptBR.home}
          </NavLink>
          {session && session.user.role !== "secretary" && (
            <NavLink className="home-link" to="/avisos">
              {ptBR.notices.title}
            </NavLink>
          )}
        </div>
      </nav>
      {session && (
        <div className="page-utilities">
          <div className="connection-area">
            <OfflineNotice />
          </div>
          <ContextHelp />
        </div>
      )}
      <main id="main-content" className="content" tabIndex={-1}>
        <ConfirmDialog
          open={confirmLeave}
          title={ptBR.offline.leaveTitle}
          confirmLabel={ptBR.offline.confirmLeave}
          onConfirm={() => void leave(true)}
          onCancel={() => setConfirmLeave(false)}
        >
          <p>{ptBR.offline.leaveHelp}</p>
        </ConfirmDialog>
        {error && <Alert tone="error">{error}</Alert>}
        {warning && (
          <Alert>
            <p>{ptBR.sessionWarning}</p>
            <Button variant="secondary" onClick={renew}>
              {ptBR.continueSession}
            </Button>
          </Alert>
        )}
        {children}
      </main>
      <SiteFooter demo={demo} />
    </>
  );
}

export function GuestHeader() {
  return (
    <>
      <header className="identity-bar">
        <div className="header-content">
          <a className="brand" href="/">
            <span className="book" aria-hidden="true" />
            {ptBR.appName}
          </a>
          <FontControls />
        </div>
      </header>
      <nav className="topbar" aria-label={ptBR.home}>
        <div className="nav-content">
          <a className="home-link" href="/">
            {ptBR.home}
          </a>
        </div>
      </nav>
    </>
  );
}
