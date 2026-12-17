import { useId, useRef, useState, type SyntheticEvent } from "react";
import { getMailTemplates, resetMailTemplate, updateMailTemplate } from "@/api";
import type { MailTemplate } from "@/api/types";
import { useApi } from "@/hooks/useApi";
import { useOnChange } from "@/hooks/useOnChange";
import { useConfirm } from "@/hooks/useConfirm";
import { useReportUnsaved } from "@/hooks/useUnsavedChanges";
import { errorFields, errorMessage } from "@/lib/errors";
import s from "./MailTemplateManager.module.css";
import page from "./style.module.css";
import ErrorText from "@/components/ErrorText";
import SubmitButton from "@/components/SubmitButton";
import RichTextEditor, { type RichTextEditorHandle } from "@/components/RichTextEditor";

type Recipient = MailTemplate["to"][number];

/** Checkbox order and labels. */
const WHO: Record<Recipient, string> = {
  klant: "Klant",
  babytheek: "Babytheek",
  arlette: "Arlette",
};

/** "E-mails": the texts of the rental-flow mails, one fold-out per mail. */
export default function MailTemplateManager() {
  const { data: loaded, error: loadError } = useApi(getMailTemplates, []);
  const [list, setList] = useState<MailTemplate[] | null>(null);

  useOnChange(loaded, setList);

  const replace = (updated: MailTemplate): void =>
    setList((prev) => (prev ?? []).map((t) => (t.key === updated.key ? updated : t)));

  return (
    <section className={page.brands} aria-labelledby="emails-title">
      <h2 id="emails-title">E-mails</h2>
      <p className={page.hint}>
        De e-mails die automatisch vertrekken bij elke stap van een reservatie. Maak tekst vet, schuin of
        een titel met de knoppen boven de tekst. Woorden tussen
        accolades, zoals {"{klant}"}, worden bij het versturen ingevuld; klik op een woord onder de tekst om
        het in te voegen. Betalingen staan in geen enkele e-mail: die regelen Arlette en de babytheek samen.
      </p>
      <ErrorText className={page.message}>{loadError}</ErrorText>
      {list && (
        <div className={s.list}>
          {list.map((template) => (
            <TemplateEditor key={template.key} template={template} onSaved={replace} />
          ))}
        </div>
      )}
    </section>
  );
}

function TemplateEditor({ template, onSaved }: { template: MailTemplate; onSaved: (t: MailTemplate) => void }) {
  const [to, setTo] = useState<Recipient[]>(template.to);
  const [subject, setSubject] = useState(template.subject);
  const [body, setBody] = useState(template.body);
  const [fields, setFields] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const { confirm, dialog } = useConfirm();
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState(false);
  // Where a clicked placeholder goes: the field last focused (default: the body)
  const subjectRef = useRef<HTMLInputElement>(null);
  const bodyRef = useRef<RichTextEditorHandle>(null);
  const lastField = useRef<"subject" | "body">("body");

  const dirty = to.join() !== template.to.join() || subject !== template.subject || body !== template.body;
  useReportUnsaved(dirty, `E-mails: ${template.moment} (aan ${template.to.map((who) => WHO[who]).join(", ") || "niemand"})`);
  const id = `mail-${template.key}`;
  const bodyId = useId();

  /** Runs a save or reset; on success `close` folds the card, on an error it stays open. */
  const run = async (action: () => Promise<MailTemplate>, close = false): Promise<void> => {
    setBusy(true);
    setError(null);
    setFields({});
    setSaved(false);
    try {
      const updated = await action();
      onSaved(updated);
      setTo(updated.to);
      setSubject(updated.subject);
      setBody(updated.body);
      if (close) setOpen(false);
      else setSaved(true);
    } catch (err) {
      const f = errorFields(err);
      if (f) setFields(f);
      else setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const save = (e: SyntheticEvent): void => {
    e.preventDefault();
    // Nothing changed: just fold the card, no request
    if (!dirty) {
      setOpen(false);
      return;
    }
    void run(() => updateMailTemplate(template.key, { to, subject, body }), true);
  };

  const reset = async (): Promise<void> => {
    const text = "De standaardtekst en -ontvangers van deze e-mail terugzetten? Je aanpassingen gaan verloren.";
    if (!(await confirm({ text, confirmLabel: "Terugzetten" }))) return;
    void run(() => resetMailTemplate(template.key));
  };

  // Kept in WHO order, like the backend stores it
  const toggleRecipient = (who: Recipient): void =>
    setTo((prev) => (Object.keys(WHO) as Recipient[]).filter((w) => (w === who ? !prev.includes(w) : prev.includes(w))));

  const insert = (name: string): void => {
    const token = `{${name}}`;
    if (lastField.current === "body") {
      bodyRef.current?.insertText(token);
      return;
    }
    const el = subjectRef.current;
    const start = el?.selectionStart ?? subject.length;
    const end = el?.selectionEnd ?? subject.length;
    setSubject(subject.slice(0, start) + token + subject.slice(end));
    requestAnimationFrame(() => {
      el?.focus();
      el?.setSelectionRange(start + token.length, start + token.length);
    });
  };

  return (
    <section className={`${s.item} ${open ? s.open : ""}`}>
      {dialog}
      <button type="button" className={s.toggle} aria-expanded={open} aria-controls={bodyId} onClick={() => setOpen(!open)}>
        <span className={s.moment}>{template.moment}</span>
        <span className={s.to}>
          {template.to.length ? `Naar ${template.to.map((w) => WHO[w]).join(" + ")}` : "Wordt niet verstuurd"}
        </span>
        {template.custom && <span className={s.badge}>Aangepast</span>}
      </button>

      {/* Stays in the DOM so it can animate (like the product page fold-outs); inert while closed */}
      <div id={bodyId} className={s.body} inert={!open}>
      <div>
      <form className={s.form} onSubmit={save}>
        <fieldset className={s.recipients}>
          <legend>Ontvangers</legend>
          {(Object.keys(WHO) as Recipient[]).map((who) => (
            <label key={who}>
              <input type="checkbox" checked={to.includes(who)} onChange={() => toggleRecipient(who)} />
              {WHO[who]}
            </label>
          ))}
        </fieldset>
        {fields.to && <p className={s.fieldError} role="alert">{fields.to}</p>}
        {to.length === 0 && <p className={s.note}>Zonder ontvangers wordt deze e-mail niet verstuurd.</p>}

        <label htmlFor={`${id}-subject`}>Onderwerp</label>
        <input
          id={`${id}-subject`}
          ref={subjectRef}
          value={subject}
          maxLength={200}
          required
          aria-invalid={Boolean(fields.subject)}
          aria-describedby={fields.subject ? `${id}-subject-error` : undefined}
          onFocus={() => (lastField.current = "subject")}
          onChange={(e) => setSubject(e.target.value)}
        />
        {fields.subject && <p className={s.fieldError} id={`${id}-subject-error`} role="alert">{fields.subject}</p>}

        <span className={s.label} id={`${id}-body-label`}>Tekst</span>
        <RichTextEditor
          id={`${id}-body`}
          ref={bodyRef}
          value={body}
          labelledBy={`${id}-body-label`}
          invalid={Boolean(fields.body)}
          describedBy={fields.body ? `${id}-body-error` : undefined}
          onFocus={() => (lastField.current = "body")}
          onChange={setBody}
        />
        {fields.body && <p className={s.fieldError} id={`${id}-body-error`} role="alert">{fields.body}</p>}

        <div className={s.placeholders} role="group" aria-label="In te voegen gegevens">
          {Object.entries(template.placeholders).map(([name, info]) => (
            <button type="button" key={name} title={info} onClick={() => insert(name)}>
              {`{${name}}`}
            </button>
          ))}
        </div>

        <ErrorText className={page.message}>{error}</ErrorText>
        {saved && !dirty && <p className={page.saved} role="status">Opgeslagen.</p>}

        <div className={s.actions}>
          <SubmitButton busy={busy}>
            Opslaan
          </SubmitButton>
          {dirty && (
            <button
              className="btn btnOutline"
              type="button"
              onClick={() => {
                setTo(template.to);
                setSubject(template.subject);
                setBody(template.body);
                setFields({});
              }}
            >
              Wijzigingen negeren
            </button>
          )}
          {template.custom && (
            <button className="btn btnOutline" type="button" disabled={busy} onClick={() => void reset()}>
              Standaardtekst terugzetten
            </button>
          )}
        </div>
      </form>
      </div>
      </div>
    </section>
  );
}
