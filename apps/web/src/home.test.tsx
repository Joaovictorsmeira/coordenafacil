import type { Role } from "@coordenafacil/shared";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { expect, it, vi } from "vitest";
import {
  Alert,
  BigTile,
  Button,
  ChoiceButtons,
  Stepper,
  TextArea,
  TextField,
  UndoToast,
} from "./components/ui.tsx";
import { Home } from "./home.tsx";
import { ptBR } from "./strings/pt-BR.ts";

const identity = vi.hoisted(() => ({ role: "teacher" as Role }));
vi.mock("./lib/session.tsx", () => ({
  useSession: () => ({
    session: { user: { id: "fixture", name: "Pessoa Fictícia", role: identity.role } },
  }),
}));
it("renders the teacher's occurrence actions and password link", () => {
  const html = renderToStaticMarkup(
    <MemoryRouter>
      <Home />
    </MemoryRouter>,
  );
  expect(html).toContain(ptBR.tiles.register);
  expect(html).toContain(ptBR.tiles.mine);
  expect(html).not.toContain(ptBR.tiles.users);
  expect(html).toContain('href="/trocar-senha"');
  expect((html.match(/disabled/g) ?? []).length).toBe(0);
  expect(html).toContain('href="/ocorrencias/nova"');
  expect(html).toContain('href="/ocorrencias"');
  expect(html).not.toContain('href="/alunos"');
  expect(html).not.toContain('href="/atestados"');
  expect(html).not.toContain('href="/painel"');
});
it("renders labels, semantics and feedback in the reusable components", () => {
  const html = renderToStaticMarkup(
    <MemoryRouter>
      <Button>{ptBR.enter}</Button>
      <TextField label={ptBR.email} hint={ptBR.loginIntro} />
      <TextArea label={ptBR.password} />
      <ChoiceButtons
        legend={ptBR.textSize}
        options={[{ value: "one", label: ptBR.home }]}
        value="one"
        onChange={() => {}}
      />
      <Stepper current={1} total={3} />
      <BigTile to="/">{ptBR.home}</BigTile>
      <Alert tone="error">{ptBR.errors.NETWORK}</Alert>
      <UndoToast message={ptBR.passwordSaved} onUndo={() => {}} onClose={() => {}} />
    </MemoryRouter>,
  );
  expect(html).toContain('aria-pressed="true"');
  expect(html).toContain(ptBR.step(1, 3));
  expect(html).toContain('role="alert"');
  expect(html).toContain('for="');
  expect(html).toContain(ptBR.undo);
});

it.each([
  ["secretary", 0],
  ["coordination", 0],
  ["direction", 0],
] as const)("shows the expected home actions for %s", (role, count) => {
  identity.role = role;
  const html = renderToStaticMarkup(
    <MemoryRouter>
      <Home />
    </MemoryRouter>,
  );
  expect(html).toContain(ptBR.roleNames[role]);
  expect((html.match(/disabled/g) ?? []).length).toBe(count);
  expect(html).not.toContain(ptBR.tiles.users);
  expect(html.includes('href="/administracao"')).toBe(role === "direction");
  expect(html).toContain('href="/alunos"');
  expect(html).toContain(ptBR.tiles.students);
  expect(html).toContain('href="/documentos"');
  expect(html).toContain('href="/atestados"');
  expect(html).not.toContain('href="/usuarios"');
  expect(html.includes('href="/painel"')).toBe(role !== "secretary");
  if (role !== "secretary") expect(html).toContain('href="/meus-retornos"');
});
