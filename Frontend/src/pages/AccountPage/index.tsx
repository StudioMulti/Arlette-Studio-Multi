import { useEffect, useState, type SyntheticEvent } from "react";
import { changeMyEmail, changeMyPassword, removeMyPhoto, updateMe, uploadMyPhoto } from "@/api";
import type { Me } from "@/api/types";
import Avatar from "@/components/Avatar";
import Container from "@/components/Container";
import ErrorText from "@/components/ErrorText";
import FormField from "@/components/FormField";
import PageHeading from "@/components/PageHeading";
import SubmitButton from "@/components/SubmitButton";
import { useAuth } from "@/context/AuthContext";
import { useFormSubmit } from "@/hooks/useFormSubmit";
import { useImagePicker } from "@/hooks/useImagePicker";
import { useLeaveGuard } from "@/hooks/useUnsavedChanges";
import { newPasswordProblem, PASSWORD_MIN } from "@/lib/password";
import s from "./style.module.css";

/** Polite success line; stays in the DOM so screen readers announce the text when it appears. */
function Success({ children }: { children: string | null }) {
  return (
    <p className={s.success} role="status">
      {children}
    </p>
  );
}

/** A picked photo waits for "Opslaan", like in the account dialog; "remove" deletes the current one on save. */
type PhotoChange = { file: File; url: string } | "remove" | null;

function ProfileForm({ me, onSaved, onDirty }: { me: Me; onSaved: (me: Me) => void; onDirty: (dirty: boolean) => void }) {
  const [firstName, setFirstName] = useState(me.firstName);
  const [lastName, setLastName] = useState(me.lastName);
  const [photo, setPhoto] = useState<PhotoChange>(null);
  const [done, setDone] = useState<string | null>(null);
  const { saving, generalError, fieldErrors, submit } = useFormSubmit();
  const picker = useImagePicker((file) => {
    setPhoto({ file, url: URL.createObjectURL(file) });
    setDone(null);
  }, "Foto kiezen");

  useEffect(() => {
    return () => {
      if (photo && photo !== "remove") URL.revokeObjectURL(photo.url);
    };
  }, [photo]);

  const dirty = firstName !== me.firstName || lastName !== me.lastName || photo !== null;
  useEffect(() => onDirty(dirty), [dirty, onDirty]);

  const preview = photo === "remove" ? null : (photo?.url ?? me.photo);

  const save = async (e: SyntheticEvent): Promise<void> => {
    e.preventDefault();
    setDone(null);
    await submit(async () => {
      let saved = await updateMe({ firstName, lastName });
      setFirstName(saved.firstName);
      setLastName(saved.lastName);
      onSaved(saved); // the name is saved even if the photo fails below
      if (photo === "remove") saved = await removeMyPhoto();
      else if (photo) saved = await uploadMyPhoto(photo.file);
      setPhoto(null);
      onSaved(saved);
      setDone("Je profiel is opgeslagen.");
    });
  };

  return (
    <form className={`card ${s.section}`} onSubmit={(e) => void save(e)} aria-labelledby="account-profiel">
      <h2 id="account-profiel">Profiel</h2>
      <div className={s.profile}>
        <div className={s.photo}>
          <Avatar className={s.avatar} src={preview} />
          <div className={s.photoActions}>
            <button className="btn btnOutline" type="button" onClick={() => picker.open()}>
              Foto kiezen
            </button>
            {picker.input}
            {preview && (
              <button
                className="btn btnOutline"
                type="button"
                onClick={() => {
                  setPhoto(me.photo ? "remove" : null);
                  setDone(null);
                }}
              >
                Foto verwijderen
              </button>
            )}
          </div>
          {photo !== null && <p className={s.note}>De foto wordt bewaard wanneer je op Opslaan klikt.</p>}
          <ErrorText className={s.error}>{fieldErrors.image}</ErrorText>
        </div>
        <div className={s.fields}>
          <FormField
            label="Voornaam"
            name="firstName"
            required
            autoComplete="given-name"
            value={firstName}
            error={fieldErrors.firstName}
            onChange={(e) => {
              setFirstName(e.target.value);
              setDone(null);
            }}
          />
          <FormField
            label="Achternaam"
            name="lastName"
            required
            autoComplete="family-name"
            value={lastName}
            error={fieldErrors.lastName}
            onChange={(e) => {
              setLastName(e.target.value);
              setDone(null);
            }}
          />
        </div>
      </div>
      {/* Only when no field shows its own error, see PasswordForm */}
      <ErrorText className={s.error}>
        {fieldErrors.image || fieldErrors.firstName || fieldErrors.lastName ? null : generalError}
      </ErrorText>
      <Success>{done}</Success>
      <div className={s.actions}>
        <SubmitButton busy={saving}>Opslaan</SubmitButton>
      </div>
    </form>
  );
}

function EmailForm({ me, onSaved, onDirty }: { me: Me; onSaved: (me: Me) => void; onDirty: (dirty: boolean) => void }) {
  const [email, setEmail] = useState(me.email ?? "");
  const [currentPassword, setCurrentPassword] = useState("");
  const [done, setDone] = useState<string | null>(null);
  const { saving, generalError, fieldErrors, submit } = useFormSubmit();

  const dirty = email !== (me.email ?? "") || currentPassword !== "";
  useEffect(() => onDirty(dirty), [dirty, onDirty]);

  const save = async (e: SyntheticEvent): Promise<void> => {
    e.preventDefault();
    setDone(null);
    await submit(async () => {
      const saved = await changeMyEmail({ email, currentPassword });
      setEmail(saved.email ?? "");
      setCurrentPassword("");
      onSaved(saved);
      setDone(`Je e-mailadres is gewijzigd. Je logt voortaan in met ${saved.email ?? email.trim()}.`);
    });
  };

  return (
    <form className={`card ${s.section}`} onSubmit={(e) => void save(e)} aria-labelledby="account-email">
      <h2 id="account-email">E-mailadres</h2>
      <p className={s.intro}>Met dit e-mailadres log je in.</p>
      <div className={s.fields}>
        <FormField
          label="E-mailadres"
          name="email"
          type="email"
          required
          autoComplete="email"
          value={email}
          error={fieldErrors.email}
          onChange={(e) => {
            setEmail(e.target.value);
            setDone(null);
          }}
        />
        <FormField
          label="Huidig wachtwoord"
          name="currentPassword"
          type="password"
          required
          autoComplete="current-password"
          value={currentPassword}
          error={fieldErrors.currentPassword}
          onChange={(e) => {
            setCurrentPassword(e.target.value);
            setDone(null);
          }}
        />
      </div>
      {/* Only when no field shows its own error, see PasswordForm */}
      <ErrorText className={s.error}>
        {fieldErrors.email || fieldErrors.currentPassword ? null : generalError}
      </ErrorText>
      <Success>{done}</Success>
      <div className={s.actions}>
        <SubmitButton busy={saving}>Opslaan</SubmitButton>
      </div>
    </form>
  );
}

function PasswordForm({ me, onSaved, onDirty }: { me: Me; onSaved: (me: Me) => void; onDirty: (dirty: boolean) => void }) {
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [repeatPassword, setRepeatPassword] = useState("");
  const [localError, setLocalError] = useState<{ field: string; message: string } | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const { saving, generalError, fieldErrors, clearErrors, submit } = useFormSubmit();
  const errors: Record<string, string | undefined> = localError
    ? { [localError.field]: localError.message }
    : fieldErrors;

  const dirty = currentPassword !== "" || newPassword !== "" || repeatPassword !== "";
  useEffect(() => onDirty(dirty), [dirty, onDirty]);

  const edited = (): void => {
    setLocalError(null);
    setDone(null);
  };

  const save = async (e: SyntheticEvent): Promise<void> => {
    e.preventDefault();
    setDone(null);
    const problem = newPasswordProblem(newPassword, repeatPassword);
    setLocalError(problem);
    if (problem) {
      clearErrors();
      return;
    }
    await submit(async () => {
      const saved = await changeMyPassword({ currentPassword, newPassword });
      setCurrentPassword("");
      setNewPassword("");
      setRepeatPassword("");
      onSaved(saved);
      setDone("Je wachtwoord is gewijzigd. Op andere toestellen ben je nu uitgelogd; hier blijf je ingelogd.");
    });
  };

  return (
    <form className={`card ${s.section}`} onSubmit={(e) => void save(e)} aria-labelledby="account-wachtwoord">
      <h2 id="account-wachtwoord">Wachtwoord</h2>
      <p className={s.intro}>Na het wijzigen word je op andere toestellen uitgelogd.</p>
      {/* lets password managers link the new password to this account */}
      <input type="email" name="username" autoComplete="username" hidden readOnly value={me.email ?? ""} />
      <div className={s.fields}>
        <FormField
          label="Huidig wachtwoord"
          name="currentPassword"
          type="password"
          required
          autoComplete="current-password"
          value={currentPassword}
          error={errors.currentPassword}
          onChange={(e) => {
            setCurrentPassword(e.target.value);
            edited();
          }}
        />
        <FormField
          label={`Nieuw wachtwoord (minstens ${PASSWORD_MIN} tekens)`}
          name="newPassword"
          type="password"
          required
          minLength={PASSWORD_MIN}
          autoComplete="new-password"
          value={newPassword}
          error={errors.newPassword}
          onChange={(e) => {
            setNewPassword(e.target.value);
            edited();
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
            edited();
          }}
        />
      </div>
      {/* A field already says what is wrong; the server's general "Ongeldige invoer" would only repeat it.
          Errors without a shown field (429, offline) still appear here. */}
      <ErrorText className={s.error}>
        {localError || errors.currentPassword || errors.newPassword || errors.repeatPassword ? null : generalError}
      </ErrorText>
      <Success>{done}</Success>
      <div className={s.actions}>
        <SubmitButton busy={saving}>Wachtwoord wijzigen</SubmitButton>
      </div>
    </form>
  );
}

export default function AccountPage() {
  const { user, setMe } = useAuth();
  const [dirty, setDirty] = useState<Record<string, boolean>>({});
  const changes = Object.keys(dirty).filter((name) => dirty[name]);
  const { dialog } = useLeaveGuard(changes.length > 0, changes);
  // Stable per section, so each form's effect only fires when its own dirty flag changes
  const [reporters] = useState(() => {
    const make = (key: string) => (value: boolean) =>
      setDirty((prev) => (prev[key] === value ? prev : { ...prev, [key]: value }));
    return { profile: make("Profiel"), email: make("E-mailadres"), password: make("Wachtwoord") };
  });

  // RequireRole renders this page only for a logged-in user
  if (!user) return null;
  const staff = user.role !== "vrijwilliger";

  return (
    <Container>
      {dialog}
      <PageHeading title="Mijn account" />
      <div className={s.page}>
        <ProfileForm me={user} onSaved={setMe} onDirty={reporters.profile} />
        {staff ? (
          <>
            <EmailForm me={user} onSaved={setMe} onDirty={reporters.email} />
            <PasswordForm me={user} onSaved={setMe} onDirty={reporters.password} />
          </>
        ) : (
          <section className={`card ${s.section}`} aria-labelledby="account-inloggen">
            <h2 id="account-inloggen">Inloggen</h2>
            <p className={s.intro}>
              Je logt in met je persoonlijke code, zonder e-mailadres of wachtwoord. Ben je je code kwijt of
              wil je een andere? Vraag het aan een beheerder.
            </p>
          </section>
        )}
      </div>
    </Container>
  );
}
