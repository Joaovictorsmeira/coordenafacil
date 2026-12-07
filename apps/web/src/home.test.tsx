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

vi.mock("./lib/session.tsx", () => ({
  useSession: () => ({
    session: { user: { id: "fixture", name: "Pessoa Fictícia", role: "teacher" } },
  }),
}));
it("renders the teacher's two future functions and password link", () => {
  const html = renderToStaticMarkup(
    <MemoryRouter>
      <Home />
    </MemoryRouter>,
  );
  expect(html).toContain(ptBR.tiles.register);
  expect(html).toContain(ptBR.tiles.mine);
  expect(html).not.toContain(ptBR.tiles.users);
  expect(html).toContain('href="/trocar-senha"');
  expect((html.match(/disabled/g) ?? []).length).toBe(2);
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
