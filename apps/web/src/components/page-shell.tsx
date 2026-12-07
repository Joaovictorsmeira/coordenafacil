import { type ReactNode, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { codeOf } from "../lib/http.ts";
import { useSession } from "../lib/session.tsx";
import { errorMessage, ptBR } from "../strings/pt-BR.ts";
import { Alert, Button } from "./ui.tsx";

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
export function PageShell({ children }: { children: ReactNode }) {
  const { session, logout, warning, resume } = useSession();
  const [error, setError] = useState("");
  async function leave() {
    try {
      await logout();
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
      <header className="topbar">
        <div className="header-content">
          <Link className="brand" to="/">
            <span className="book" aria-hidden="true" />
            {ptBR.appName}
          </Link>
          <nav aria-label={ptBR.home}>
            <Link className="home-link" to="/">
              {ptBR.home}
            </Link>
            {session && (
              <>
                <span className="signed-in">{session.user.name}</span>
                <Button variant="quiet" onClick={leave}>
                  {ptBR.logout}
                </Button>
              </>
            )}
            <FontControls />
          </nav>
        </div>
      </header>
      <main id="main-content" className="content" tabIndex={-1}>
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
    </>
  );
}

export function GuestHeader() {
  return (
    <header className="topbar">
      <div className="header-content">
        <a className="brand" href="/">
          <span className="book" aria-hidden="true" />
          {ptBR.appName}
        </a>
        <nav aria-label={ptBR.home}>
          <a className="home-link" href="/">
            {ptBR.home}
          </a>
          <FontControls />
        </nav>
      </div>
    </header>
  );
}
