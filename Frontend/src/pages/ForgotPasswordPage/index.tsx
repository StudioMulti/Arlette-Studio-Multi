import { useState, type SyntheticEvent } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import FormField from "@/components/FormField";
import SubmitButton from "@/components/SubmitButton";
import LoginShell from "@/pages/LoginPage/LoginShell";
import s from "@/pages/LoginPage/style.module.css";
import { submitForgot } from "./submitForgot";

/** The login page hands over the typed email in router state (never in the URL). */
function initialEmail(state: unknown): string {
  return state && typeof state === "object" && "email" in state && typeof state.email === "string" ? state.email : "";
}

/** /wachtwoord-vergeten: staff ask for a reset link by email. */
export default function ForgotPasswordPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const [email, setEmail] = useState(() => initialEmail(location.state));
  const [error, setError] = useState<string | null>(null);
  // stays on until the confirmation page replaces this one, so a second click sends nothing
  const [saving, setSaving] = useState(false);

  const send = (e: SyntheticEvent): void => {
    e.preventDefault();
    const problem = submitForgot(email, navigate);
    setError(problem);
    setSaving(!problem);
  };

  return (
    <LoginShell>
      <form className={`${s.card} ${s.cardPlain}`} onSubmit={send} aria-labelledby="vergeten-titel">
        <div className={s.marketingText}>
          <h1 id="vergeten-titel">Wachtwoord vergeten</h1>
        </div>
        <p className={s.intro}>
          Vul het e-mailadres van je account in. Je ontvangt een e-mail met een link om een nieuw wachtwoord in te
          stellen.
        </p>
        <div className={s.textInputs}>
          <FormField
            label="E-mailadres"
            name="email"
            type="email"
            required
            autoComplete="email"
            value={email}
            error={error ?? undefined}
            onChange={(e) => {
              setEmail(e.target.value);
              setError(null);
            }}
          />
        </div>
        <SubmitButton className={`btn ${s.loginBtn}`} busy={saving}>Stuur herstellink</SubmitButton>
        <p className={s.note}>
          Ben je vrijwilliger? Je logt in met je code. Ben je die kwijt, vraag dan een beheerder om hulp.
        </p>
        <Link className={s.backLink} to="/login">Terug naar inloggen</Link>
      </form>
    </LoginShell>
  );
}
