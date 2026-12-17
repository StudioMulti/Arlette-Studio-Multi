import { useEffect, useRef } from "react";
import { Link } from "react-router-dom";
import LoginShell from "@/pages/LoginPage/LoginShell";
import s from "@/pages/LoginPage/style.module.css";

/**
 * /wachtwoord-vergeten/verzonden: where the forgot-password form always ends up, whether or not the
 * account exists or the request succeeded.
 */
export default function ForgotPasswordSentPage() {
  const headingRef = useRef<HTMLHeadingElement>(null);

  // the form is replaced by this card: move focus so screen readers read it
  useEffect(() => {
    headingRef.current?.focus();
  }, []);

  return (
    <LoginShell>
      <section className={`${s.card} ${s.cardPlain}`} aria-labelledby="verzonden-titel">
        <div className={s.marketingText}>
          <h1 id="verzonden-titel" ref={headingRef} tabIndex={-1}>Controleer je e-mail</h1>
        </div>
        <p className={s.message}>
          Als er een account bestaat voor het opgegeven e-mailadres, ontvang je binnenkort een e-mail met een link
          om een nieuw wachtwoord in te stellen. De link is 1 uur geldig.
        </p>
        <p className={s.note}>Geen e-mail ontvangen? Kijk ook in je map met ongewenste e-mail.</p>
        <Link className={`btn ${s.loginBtn}`} to="/login">Terug naar inloggen</Link>
      </section>
    </LoginShell>
  );
}
