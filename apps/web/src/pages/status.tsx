import { Link } from "react-router-dom";
import { ptBR } from "../strings/pt-BR.ts";
export function StatusPage({ denied = false }: { denied?: boolean }) {
  return (
    <section className="status-page">
      <h1>{denied ? ptBR.noPermission : ptBR.notFound}</h1>
      <p className="intro">{denied ? ptBR.noPermissionHelp : ptBR.notFoundHelp}</p>
      <Link className="button primary" to="/">
        {ptBR.returnHome}
      </Link>
    </section>
  );
}
