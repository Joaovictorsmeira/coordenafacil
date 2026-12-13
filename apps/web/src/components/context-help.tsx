import { useLocation } from "react-router-dom";
import { useSession } from "../lib/session.tsx";
import { ptBR } from "../strings/pt-BR.ts";

function Help({ steps }: { steps: readonly string[] }) {
  return (
    <aside className="context-help" aria-label={ptBR.help.title}>
      <details>
        <summary>{ptBR.help.title}</summary>
        <ol>
          {steps.map((step) => (
            <li key={step}>{step}</li>
          ))}
        </ol>
      </details>
    </aside>
  );
}
export function ContextHelp() {
  const { pathname } = useLocation(),
    { session } = useSession();
  if (!session) return null;
  const key = pathname.startsWith("/ocorrencias/nova")
    ? "register"
    : pathname.startsWith("/ocorrencias") || pathname.startsWith("/meus-retornos")
      ? "occurrences"
      : pathname.startsWith("/alunos") || pathname.startsWith("/turmas")
        ? "students"
        : pathname.startsWith("/atestados")
          ? "certificates"
          : pathname.startsWith("/documentos")
            ? "documents"
            : pathname.startsWith("/painel")
              ? "dashboard"
              : pathname.startsWith("/administracao")
                ? "admin"
                : pathname === "/"
                  ? "home"
                  : null;
  if (!key) return null;
  const screenKey = `${session.user.id}:${session.user.role}:${key}`;
  return <Help key={screenKey} steps={ptBR.help[key]} />;
}
