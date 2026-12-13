import type { Role } from "@coordenafacil/shared";
import { Link, useLocation } from "react-router-dom";
import { Alert, BigTile } from "./components/ui.tsx";
import { useSession } from "./lib/session.tsx";
import { ptBR } from "./strings/pt-BR.ts";

const tiles: Record<Role, readonly (keyof typeof ptBR.tiles)[]> = {
  teacher: ["register", "mine"],
  secretary: ["students", "certificates", "documents"],
  coordination: ["register", "dashboard", "students", "certificates", "documents"],
  direction: ["register", "dashboard", "students", "certificates", "documents"],
};
const destinations: Partial<Record<keyof typeof ptBR.tiles, string>> = {
  register: "/ocorrencias/nova",
  dashboard: "/painel",
  mine: "/ocorrencias",
  followUp: "/ocorrencias",
  returns: "/meus-retornos",
  students: "/alunos",
  documents: "/documentos",
  certificates: "/atestados",
};
export function Home() {
  const { session } = useSession(),
    location = useLocation();
  if (!session) return null;
  return (
    <section className="home-page">
      <p className="eyebrow">{ptBR.roleNames[session.user.role]}</p>
      <h1>{ptBR.greeting(session.user.name)}</h1>
      <p className="intro">{ptBR.startPrompt}</p>
      {location.state?.passwordSaved && <Alert tone="success">{ptBR.passwordSaved}</Alert>}
      {tiles[session.user.role].some((key) => !destinations[key]) && (
        <p className="future-notice">{ptBR.futureNotice}</p>
      )}
      <div className="tiles">
        {tiles[session.user.role].map((key) => (
          <BigTile
            key={key}
            {...(destinations[key] ? { to: destinations[key] } : { disabled: true })}
          >
            {ptBR.tiles[key]}
          </BigTile>
        ))}
      </div>
      <section className="home-tools" aria-label={ptBR.quickAccess}>
        <h2>{ptBR.quickAccess}</h2>
        <div className="actions">
          {(session.user.role === "coordination" || session.user.role === "direction") && (
            <>
              <Link className="button secondary" to="/ocorrencias">
                {ptBR.tiles.followUp}
              </Link>
              <Link className="button secondary" to="/meus-retornos">
                {ptBR.tiles.returns}
              </Link>
              <Link className="button secondary" to="/painel/estatisticas">
                {ptBR.statistics.title}
              </Link>
            </>
          )}
          {session.user.role === "direction" && (
            <Link className="button secondary" to="/administracao">
              {ptBR.operations.title}
            </Link>
          )}
          <Link className="button secondary" to="/trocar-senha">
            {ptBR.changePassword}
          </Link>
        </div>
      </section>
    </section>
  );
}
