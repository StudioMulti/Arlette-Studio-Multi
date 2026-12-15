import { useEffect, useRef, useState, type SyntheticEvent } from "react";
import { Link, useLocation } from "react-router-dom";
import { requestPasswordReset } from "@/api";
import ErrorText from "@/components/ErrorText";
import FormField from "@/components/FormField";
import SubmitButton from "@/components/SubmitButton";
import { useFormSubmit } from "@/hooks/useFormSubmit";
import LoginShell from "@/pages/LoginPage/LoginShell";
import s from "@/pages/LoginPage/style.module.css";

/** The login page hands over the typed email in router state (never in the URL). */
function initialEmail(state: unknown): string {
  return state && typeof state === "object" && "email" in state && typeof state.email === "string" ? state.email : "";
}

/** /wachtwoord-vergeten: staff ask for a reset link by email. */
export default function ForgotPasswordPage() {
  const location = useLocation();
  const [email, setEmail] = useState(() => initialEmail(location.state));
  const [sent, setSent] = useState(false);
  const { saving, generalError, fieldErrors, submit } = useFormSubmit();
  const headingRef = useRef<HTMLHeadingElement>(null);

  // the form is swapped for the message: move focus so screen readers read the new card
  useEffect(() => {
    if (sent) headingRef.current?.focus();
  }, [sent]);

  const send = async (e: SyntheticEvent): Promise<void> => {
    e.preventDefault();
    await submit(async () => {
      await requestPasswordReset(email.trim());
      setSent(true);
    });
  };

  if (sent) {
    return (
      <LoginShell>
        <section className={`${s.card} ${s.cardPlain}`} aria-labelledby="vergeten-titel">
          <div className={s.marketingText}>
            <h1 id="vergeten-titel" ref={headingRef} tabIndex={-1}>Controleer uw e-mail</h1>
          </div>
          <p className={s.message}>
            Als er een account met dit e-mailadres bestaat, ontvangt u binnen enkele minuten een e-mail met een link
            om een nieuw wachtwoord in te stellen. De link is 1 uur geldig.
          </p>
          <p className={s.note}>Geen e-mail ontvangen? Kijk ook in uw map met ongewenste e-mail.</p>
          <Link className={`btn ${s.loginBtn}`} to="/login">Terug naar inloggen</Link>
        </section>
      </LoginShell>
    );
  }

  return (
    <LoginShell>
      <form className={`${s.card} ${s.cardPlain}`} onSubmit={(e) => void send(e)} aria-labelledby="vergeten-titel">
        <div className={s.marketingText}>
          <h1 id="vergeten-titel">Wachtwoord vergeten</h1>
        </div>
        <p className={s.intro}>
          Vul het e-mailadres van uw account in. U ontvangt een e-mail met een link om een nieuw wachtwoord in te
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
            error={fieldErrors.email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </div>
        <SubmitButton className={`btn ${s.loginBtn}`} busy={saving}>Stuur herstellink</SubmitButton>
        <ErrorText className={s.error}>{fieldErrors.email ? null : generalError}</ErrorText>
        <p className={s.note}>
          Bent u vrijwilliger? U logt in met uw code. Bent u die kwijt, vraag dan een beheerder om hulp.
        </p>
        <Link className={s.backLink} to="/login">Terug naar inloggen</Link>
      </form>
    </LoginShell>
  );
}
