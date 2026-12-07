import { Component, type ErrorInfo, type ReactNode } from "react";
import { ptBR } from "../strings/pt-BR.ts";

export class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(_error: Error, _info: ErrorInfo) {}
  render() {
    if (this.state.failed)
      return (
        <main className="content error-page">
          <h1>{ptBR.unexpected}</h1>
          <p>{ptBR.unexpectedHelp}</p>
          <button type="button" className="button primary" onClick={() => location.reload()}>
            {ptBR.reload}
          </button>
        </main>
      );
    return this.props.children;
  }
}
