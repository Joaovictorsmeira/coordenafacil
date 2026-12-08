import type { Role } from "@coordenafacil/shared";
import { Link, useLocation } from "react-router-dom";
import { Alert, BigTile } from "./components/ui.tsx";
import { useSession } from "./lib/session.tsx";
import { ptBR } from "./strings/pt-BR.ts";

const tiles: Record<Role, readonly (keyof typeof ptBR.tiles)[]> = {
  teacher: ["register", "mine"],
  secretary: ["students", "certificates", "documents"],
  coordination: ["register", "followUp", "returns", "students", "documents"],
  direction: ["register", "followUp", "returns", "students", "users"],
};
const destinations: Partial<Record<keyof typeof ptBR.tiles, string>> = {
  register: "/ocorrencias/nova",
  mine: "/ocorrencias",
  followUp: "/ocorrencias",
  returns: "/meus-retornos",
  students: "/alunos",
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
      <p className="future-notice">{ptBR.futureNotice}</p>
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
      <Link className="text-link" to="/trocar-senha">
        {ptBR.changePassword}
      </Link>
    </section>
  );
}
