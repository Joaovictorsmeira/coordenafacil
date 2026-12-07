import { changePasswordSchema } from "@coordenafacil/shared";
import { type FormEvent, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Alert, Button, TextField } from "../components/ui.tsx";
import { codeOf, http, sessionSchema } from "../lib/http.ts";
import { useSession } from "../lib/session.tsx";
import { errorMessage, ptBR } from "../strings/pt-BR.ts";

export function ChangePasswordPage() {
  const { session, accept } = useSession(),
    navigate = useNavigate();
  const [currentPassword, setCurrent] = useState(""),
    [newPassword, setNew] = useState(""),
    [confirm, setConfirm] = useState(""),
    [error, setError] = useState(""),
    [pending, setPending] = useState(false);
  async function submit(event: FormEvent) {
    event.preventDefault();
    setError("");
    if (newPassword !== confirm) {
      setError(ptBR.passwordMismatch);
      return;
    }
    const parsed = changePasswordSchema.safeParse({ currentPassword, newPassword });
    if (!parsed.success) {
      setError(ptBR.errors.WEAK_PASSWORD);
      return;
    }
    setPending(true);
    try {
      accept(await http("/api/auth/password", sessionSchema, parsed.data));
      setCurrent("");
      setNew("");
      setConfirm("");
      navigate("/", { replace: true, state: { passwordSaved: true } });
    } catch (reason) {
      setError(errorMessage(codeOf(reason)));
    } finally {
      setPending(false);
    }
  }
  return (
    <section className="auth-card">
      <h1>{session?.user.mustChangePassword ? ptBR.changeRequired : ptBR.changePassword}</h1>
      <p className="intro">
        {session?.user.mustChangePassword ? ptBR.changeIntro : ptBR.changeOptional}
      </p>
      <form onSubmit={submit}>
        {error && <Alert tone="error">{error}</Alert>}
        <TextField
          label={ptBR.currentPassword}
          type="password"
          autoComplete="current-password"
          required
          value={currentPassword}
          onChange={(event) => setCurrent(event.target.value)}
        />
        <TextField
          label={ptBR.newPassword}
          hint={ptBR.passwordHint}
          type="password"
          autoComplete="new-password"
          minLength={10}
          required
          value={newPassword}
          onChange={(event) => setNew(event.target.value)}
        />
        <TextField
          label={ptBR.confirmPassword}
          type="password"
          autoComplete="new-password"
          minLength={10}
          required
          value={confirm}
          onChange={(event) => setConfirm(event.target.value)}
        />
        <Button type="submit" disabled={pending}>
          {pending ? ptBR.saving : ptBR.savePassword}
        </Button>
      </form>
    </section>
  );
}
