import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { Home } from "./home.tsx";
import { ptBR } from "./strings/pt-BR.ts";

it("renders the project heading and home link", () => {
  const html = renderToStaticMarkup(<Home />);
  expect(html).toContain(`<h1>${ptBR.appName}</h1>`);
  expect(html).toContain('href="/"');
  expect(html).not.toContain(ptBR.demoNotice);
});

it("identifies fictitious data in the demo", () => {
  expect(renderToStaticMarkup(<Home demo />)).toContain(ptBR.demoNotice);
});
