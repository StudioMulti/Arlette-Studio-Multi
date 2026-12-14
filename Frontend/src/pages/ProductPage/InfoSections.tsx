import { useId, useState, type ReactNode } from "react";
import { getPromises } from "@/api";
import { useApi } from "@/hooks/useApi";
import s from "./style.module.css";

/** Yellow fold-out block of the middle column ("Specificaties", "Omschrijving"), animated like the catalogue filters. */
export function Accordion({ title, children }: { title: string; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const bodyId = useId();

  return (
    <section className={`${s.accordion} ${open ? s.accordionOpen : ""}`}>
      <h2>
        <button type="button" className={s.accordionToggle} aria-expanded={open} aria-controls={bodyId} onClick={() => setOpen(!open)}>
          <span className={s.accordionTitle}>{title}</span>
          <span className={s.chevron} aria-hidden="true" />
        </button>
      </h2>
      {/* Stays in the DOM so it can animate; inert keeps it out of reach while closed */}
      <div id={bodyId} className={s.accordionBody} inert={!open}>
        <div>
          <div className={s.accordionContent}>{children}</div>
        </div>
      </div>
    </section>
  );
}

/**
 * "Waarom kiezen voor de Buggytheek": selling points under the fold-outs, each with a checkmark.
 * Texts come from the backend (admins edit them under Overzicht website); nothing shows until they load.
 * An h2, like the fold-outs it sits beside: an h3 would read as part of "Omschrijving".
 */
export function Promises() {
  const titleId = useId();
  const { data: promises } = useApi(getPromises, []);
  if (!promises?.length) return null;

  return (
    <section className={s.promisesBlock} aria-labelledby={titleId}>
      <h2 id={titleId} className={s.promisesTitle}>Waarom kiezen voor de Buggytheek</h2>
      <ul className={s.promises}>
        {promises.map((text, i) => (
          <li key={i}>
            <svg className={s.check} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3"
                 strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M3 13l6 6L21 5" />
            </svg>
            <span>{text}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
