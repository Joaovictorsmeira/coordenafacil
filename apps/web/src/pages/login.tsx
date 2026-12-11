import { loginSchema } from "@coordenafacil/shared";
import { type FormEvent, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Alert, Button, TextField } from "../components/ui.tsx";
import { codeOf, http, type Session, sessionSchema } from "../lib/http.ts";
import { useSession } from "../lib/session.tsx";
import {
  logoutPendingKey,
  offline,
  preference,
  savePreference,
  sharedComputerKey,
} from "../offline/runtime.ts";
import { errorMessage, ptBR } from "../strings/pt-BR.ts";

export function LoginForm({ onSuccess }: { onSuccess: (session: Session) => void }) {
  const [email, setEmail] = useState(""),
    [password, setPassword] = useState(""),
    [error, setError] = useState(""),
    [pending, setPending] = useState(false),
    [show, setShow] = useState(false),
    [shared, setShared] = useState(() => preference(sharedComputerKey));
  async function submit(event: FormEvent) {
    event.preventDefault();
    setError("");
    const parsed = loginSchema.safeParse({ email, password });
    if (!parsed.success) {
      setError(ptBR.errors.INVALID_INPUT);
      return;
    }
    setPending(true);
    try {
      const value = await http("/api/auth/login", sessionSchema, parsed.data);
      await offline.setShared(shared);
      savePreference(logoutPendingKey, false);
      setPassword("");
      onSuccess(value);
    } catch (reason) {
      setError(errorMessage(codeOf(reason)));
    } finally {
      setPending(false);
    }
  }
  return (
    <form onSubmit={submit}>
      {error && <Alert tone="error">{error}</Alert>}
      <TextField
        label={ptBR.email}
        type="email"
        autoComplete="username"
        required
        value={email}
        onChange={(event) => setEmail(event.target.value)}
      />
      <TextField
        label={ptBR.password}
        type={show ? "text" : "password"}
        autoComplete="current-password"
        required
        value={password}
        onChange={(event) => setPassword(event.target.value)}
      />
      <label className="checkbox">
        <input type="checkbox" checked={show} onChange={(event) => setShow(event.target.checked)} />
        {ptBR.showPassword}
      </label>
      <Button type="submit" disabled={pending}>
        {pending ? ptBR.entering : ptBR.enter}
      </Button>
      <label className="checkbox">
        <input
          type="checkbox"
          checked={shared}
          onChange={(event) => setShared(event.target.checked)}
        />
        {ptBR.offline.sharedComputer}
      </label>
      <p className="field-hint">{ptBR.offline.sharedHelp}</p>
    </form>
  );
}
export function LoginPage() {
  const { accept } = useSession(),
    navigate = useNavigate();
  return (
    <section className="auth-card">
      <p className="eyebrow">{ptBR.appDescription}</p>
      <h1>{ptBR.loginTitle}</h1>
      <p className="intro">{ptBR.loginIntro}</p>
      <LoginForm
        onSuccess={(value) => {
          accept(value);
          navigate(value.user.mustChangePassword ? "/trocar-senha" : "/", { replace: true });
        }}
      />
    </section>
  );
}
