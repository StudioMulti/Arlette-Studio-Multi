import { useEffect, useRef, useState, type ReactNode, type SyntheticEvent } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { resetPassword } from "@/api";
import ErrorText from "@/components/ErrorText";
import FormField from "@/components/FormField";
import SubmitButton from "@/components/SubmitButton";
import { useAuth } from "@/context/AuthContext";
import { useFormSubmit } from "@/hooks/useFormSubmit";
import { newPasswordProblem, PASSWORD_MIN } from "@/lib/password";
import { isResetToken } from "@/lib/resetToken";
import LoginShell from "@/pages/LoginPage/LoginShell";
import s from "@/pages/LoginPage/style.module.css";

type Outcome = "invalidLink" | "done";

/** Card with a heading that takes focus when it replaces the form. */
function MessageCard({ title, children }: { title: string; children: ReactNode }) {
  const headingRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    headingRef.current?.focus();
  }, []);

  return (
    <section className={`${s.card} ${s.cardPlain}`} aria-labelledby="herstellen-titel">
      <div className={s.marketingText}>
        <h1 id="herstellen-titel" ref={headingRef} tabIndex={-1}>{title}</h1>
      </div>
      {children}
    </section>
  );
}

/** /wachtwoord-herstellen?token=…: the link from the reset mail. */
export default function ResetPasswordPage() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  // kept in state: the token leaves the URL after success, the page must not flip to "invalid"
  const [token] = useState(() => params.get("token"));
  const [newPassword, setNewPassword] = useState("");
  const [repeatPassword, setRepeatPassword] = useState("");
  const [localError, setLocalError] = useState<{ field: string; message: string } | null>(null);
  const [outcome, setOutcome] = useState<Outcome | null>(isResetToken(token) ? null : "invalidLink");
  const { saving, generalError, fieldErrors, clearErrors, submit } = useFormSubmit();
  const errors: Record<string, string | undefined> = localError ? { [localError.field]: localError.message } : fieldErrors;

  const save = async (e: SyntheticEvent): Promise<void> => {
    e.preventDefault();
    const problem = newPasswordProblem(newPassword, repeatPassword);
    setLocalError(problem);
    if (problem) {
      clearErrors();
      return;
    }
    await submit(async () => {
      await resetPassword(token ?? "", newPassword);
      setNewPassword("");
      setRepeatPassword("");
      setOutcome("done");
      // drop the used token from the address bar and history
      void navigate("/wachtwoord-herstellen", { replace: true });
      // the backend ended every session of that account; a session on this device must not linger in the UI
      if (user) {
        try {
          await logout();
        } catch {
          // the server session is gone already; the next /api/me call settles the UI
        }
      }
    });
  };

  const content = (() => {
    if (outcome === "invalidLink") {
      return (
        <MessageCard title="Ongeldige link">
          <p className={s.message}>
            Deze link om je wachtwoord te herstellen is ongeldig of onvolledig. Vraag een nieuwe link aan.
          </p>
          <Link className={`btn ${s.loginBtn}`} to="/wachtwoord-vergeten">Nieuwe link aanvragen</Link>
          <Link className={s.backLink} to="/login">Terug naar inloggen</Link>
        </MessageCard>
      );
    }
    if (outcome === "done") {
      return (
        <MessageCard title="Wachtwoord gewijzigd">
          <p className={s.message} role="status">
            Je wachtwoord is gewijzigd. Je kunt nu inloggen met je nieuwe wachtwoord.
          </p>
          <Link className={`btn ${s.loginBtn}`} to="/login">Inloggen</Link>
        </MessageCard>
      );
    }
    return (
      <form className={`${s.card} ${s.cardPlain}`} onSubmit={(e) => void save(e)} aria-labelledby="herstellen-titel">
        <div className={s.marketingText}>
          <h1 id="herstellen-titel">Nieuw wachtwoord instellen</h1>
        </div>
        <p className={s.intro}>Kies een nieuw wachtwoord. Daarna word je op alle toestellen uitgelogd.</p>
        <div className={s.textInputs}>
          <FormField
            label={`Nieuw wachtwoord (minstens ${PASSWORD_MIN} tekens)`}
            name="newPassword"
            type="password"
            required
            autoComplete="new-password"
            value={newPassword}
            error={errors.newPassword}
            onChange={(e) => {
              setNewPassword(e.target.value);
              setLocalError(null);
            }}
          />
          <FormField
            label="Herhaal nieuw wachtwoord"
            name="repeatPassword"
            type="password"
            required
            autoComplete="new-password"
            value={repeatPassword}
            error={errors.repeatPassword}
            onChange={(e) => {
              setRepeatPassword(e.target.value);
              setLocalError(null);
            }}
          />
        </div>
        <SubmitButton className={`btn ${s.loginBtn}`} busy={saving}>Wachtwoord opslaan</SubmitButton>
        {fieldErrors.token && !localError ? (
          <div role="alert">
            <p className={s.error}>{fieldErrors.token}</p>
            <p className={s.backLink}>
              <Link to="/wachtwoord-vergeten">Nieuwe link aanvragen</Link>
            </p>
          </div>
        ) : (
          <ErrorText className={s.error}>
            {localError || fieldErrors.newPassword || fieldErrors.repeatPassword ? null : generalError}
          </ErrorText>
        )}
      </form>
    );
  })();

  return (
    <LoginShell>
      {/* the token is in this page's URL: never send it along as referrer (React hoists this to <head>) */}
      <meta name="referrer" content="no-referrer" />
      {content}
    </LoginShell>
  );
}
