import { ptBR } from "./strings/pt-BR.ts";

export function Home({ demo = false }: { demo?: boolean }) {
  return (
    <>
      {demo && <aside className="demo-notice">{ptBR.demoNotice}</aside>}
      <header className="topbar">
        <div className="content">
          <a href="/" aria-current="page">
            <span className="book" aria-hidden="true" />
            {ptBR.home}
          </a>
        </div>
      </header>
      <main className="content">
        <h1>{ptBR.appName}</h1>
      </main>
    </>
  );
}
