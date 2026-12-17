import { useId, useRef, useState, type ChangeEvent, type SyntheticEvent } from "react";
import {
  getPromises,
  MAX_PROMISE_ICON_BYTES,
  MAX_PROMISE_LENGTH,
  MAX_PROMISES,
  resetPromiseIcon,
  updatePromises,
  uploadPromiseIcon,
} from "@/api";
import type { Promises } from "@/api/types";
import ErrorText from "@/components/ErrorText";
import { CheckIcon } from "@/components/Icons";
import SubmitButton from "@/components/SubmitButton";
import { useApi } from "@/hooks/useApi";
import { useOnChange } from "@/hooks/useOnChange";
import { useReportUnsaved } from "@/hooks/useUnsavedChanges";
import { errorFields, errorMessage } from "@/lib/errors";
import s from "./style.module.css";

/**
 * "Beloftes": the texts under "Waarom kiezen voor de Buggytheek" on every product page, and the icon in front of
 * them. The fields start with what is live now; saving replaces the whole list. The icon saves on its own.
 */
export default function PromiseManager() {
  const { data: loaded, error: loadError, loading } = useApi(getPromises, []);
  const [saved, setSaved] = useState<string[] | null>(null);
  const [texts, setTexts] = useState<string[] | null>(null);
  const [fields, setFields] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [icon, setIcon] = useState<string | null>(null);

  useOnChange(loaded, (next) => {
    if (!next) return;
    setSaved(next.texts);
    setTexts(next.texts);
    setIcon(next.icon);
  });

  const dirty = texts !== null && saved !== null && texts.join("\n") !== saved.join("\n");
  useReportUnsaved(dirty, "Beloftes");

  const edit = (next: string[]): void => {
    setTexts(next);
    setFields({});
    setDone(false);
  };

  const submit = async (e: SyntheticEvent): Promise<void> => {
    e.preventDefault();
    if (!texts) return;
    setBusy(true);
    setError(null);
    setFields({});
    try {
      const result = await updatePromises(texts);
      setSaved(result.texts);
      setTexts(result.texts);
      setDone(true);
    } catch (err) {
      const f = errorFields(err);
      if (f) setFields(f);
      setError(f?.promises ?? (f ? null : errorMessage(err)));
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className={s.brands} aria-labelledby="beloftes-title">
      <h2 id="beloftes-title">Beloftes</h2>
      <p className={s.hint}>
        De punten onder &ldquo;Waarom kiezen voor de Buggytheek&rdquo; op elke productpagina, in deze volgorde.
      </p>
      <ErrorText className={s.message}>{loadError}</ErrorText>
      {loading && <p className={s.hint} role="status">Laden…</p>}

      {loaded && <IconSetting icon={icon} onChange={(next) => setIcon(next.icon)} />}

      {texts && (
        <form className={s.promiseForm} onSubmit={(e) => void submit(e)} noValidate>
          <ol className={s.promiseList}>
            {texts.map((text, i) => (
              <li key={i}>
                <PromiseField
                  index={i}
                  value={text}
                  error={fields[`promises.${i}`]}
                  canRemove={texts.length > 1}
                  onChange={(value) => edit(texts.map((t, j) => (j === i ? value : t)))}
                  onRemove={() => edit(texts.filter((_, j) => j !== i))}
                />
              </li>
            ))}
          </ol>

          {texts.length < MAX_PROMISES && (
            <button type="button" className={s.promiseAdd} onClick={() => edit([...texts, ""])}>
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <circle cx="12" cy="12" r="10" />
                <path d="M12 7.5v9M7.5 12h9" />
              </svg>
              Belofte toevoegen
            </button>
          )}

          <ErrorText className={s.message}>{error}</ErrorText>
          <div className={s.status} role="status">
            {done && <p className={s.saved}>Opgeslagen.</p>}
          </div>

          <div className={s.promiseActions}>
            <SubmitButton busy={busy} disabled={!dirty}>
              Opslaan
            </SubmitButton>
            <button className="btn btnOutline" type="button" disabled={!dirty} onClick={() => saved && edit(saved)}>
              Annuleren
            </button>
          </div>
        </form>
      )}
    </section>
  );
}

interface FieldProps {
  index: number;
  value: string;
  error?: string;
  canRemove: boolean;
  onChange: (value: string) => void;
  onRemove: () => void;
}

/** One promise: a 4-line text area (a promise may be a few sentences), with its remove link beside the label. */
function PromiseField({ index, value, error, canRemove, onChange, onRemove }: FieldProps) {
  const id = useId();
  const label = `Belofte ${index + 1}`;
  return (
    <div className={s.promiseField}>
      <span className={s.promiseLabelRow}>
        <label htmlFor={id}>{label}</label>
        <button type="button" className={s.promiseRemove} disabled={!canRemove} aria-label={`${label} verwijderen`} onClick={onRemove}>
          Verwijderen
        </button>
      </span>
      <textarea
        id={id}
        rows={4}
        maxLength={MAX_PROMISE_LENGTH}
        required
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${id}-error` : undefined}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
      <ErrorText className={s.promiseError} id={`${id}-error`}>{error}</ErrorText>
    </div>
  );
}

/**
 * The icon in front of each promise: the built-in checkmark or an uploaded SVG. The preview uses the product page's
 * box, so what fits here fits there; a bigger drawing is scaled down (or cropped), it never moves the text.
 */
function IconSetting({ icon, onChange }: { icon: string | null; onChange: (next: Promises) => void }) {
  const inputId = useId();
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const run = async (action: () => Promise<Promises>): Promise<void> => {
    setBusy(true);
    setError(null);
    try {
      onChange(await action());
    } catch (err) {
      setError(errorFields(err)?.svg ?? errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const choose = (e: ChangeEvent<HTMLInputElement>): void => {
    const file = e.target.files?.[0];
    e.target.value = ""; // the same file can be chosen again after an error
    if (!file) return;
    if (file.type !== "image/svg+xml" && !file.name.toLowerCase().endsWith(".svg")) {
      setError("Kies een SVG-bestand");
      return;
    }
    if (file.size > MAX_PROMISE_ICON_BYTES) {
      setError(`Het icoon mag maximaal ${MAX_PROMISE_ICON_BYTES / 1024} kB zijn`);
      return;
    }
    void run(async () => uploadPromiseIcon(await file.text()));
  };

  return (
    <div className={s.promiseIcon}>
      <span className={s.promiseIconLabel} id={`${inputId}-label`}>Icoon</span>
      <div className={s.promiseIconRow}>
        <span className={s.promiseIconPreview} role="img" aria-label={icon ? "Eigen icoon" : "Standaard vinkje"}>
          {icon ? <img src={icon} alt="" /> : <CheckIcon />}
        </span>
        <input
          ref={input}
          id={inputId}
          className="visuallyHidden"
          type="file"
          accept=".svg,image/svg+xml"
          aria-labelledby={`${inputId}-label`}
          onChange={choose}
        />
        <button className="btn btnOutline" type="button" disabled={busy} onClick={() => input.current?.click()}>
          {busy ? "Bezig…" : "SVG kiezen"}
        </button>
        {icon && (
          <button className={s.promiseRemove} type="button" disabled={busy} onClick={() => void run(resetPromiseIcon)}>
            Standaard vinkje terugzetten
          </button>
        )}
      </div>
      <p className={s.hint}>
        Een SVG van maximaal {MAX_PROMISE_ICON_BYTES / 1024} kB. Een vierkant icoon past het best: het krijgt dezelfde
        plaats als het vinkje en wordt verkleind (of bijgesneden) als het groter is.
      </p>
      <ErrorText className={s.promiseError}>{error}</ErrorText>
    </div>
  );
}
