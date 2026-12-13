import { Component, type ErrorInfo, type ReactNode } from "react";
import { ptBR } from "../strings/pt-BR.ts";
import { GuestHeader, SiteFooter } from "./page-shell.tsx";

export class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(_error: Error, _info: ErrorInfo) {}
  render() {
    if (this.state.failed)
      return (
        <div className="application">
          <GuestHeader />
          <main className="content error-page">
            <h1>{ptBR.unexpected}</h1>
            <p>{ptBR.unexpectedHelp}</p>
            <button type="button" className="button primary" onClick={() => location.reload()}>
              {ptBR.reload}
            </button>
          </main>
          <SiteFooter
            demo={
              typeof document !== "undefined" && document.documentElement.dataset.appEnv === "demo"
            }
          />
        </div>
      );
    return this.props.children;
  }
}
