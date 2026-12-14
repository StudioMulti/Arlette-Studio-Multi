import { useState } from "react";
import { useNavigate } from "react-router-dom";
import Container from "@/components/Container";
import { BYB_AGES, BYB_TYPES, bybCatalogUrl, type BybChoice } from "@/lib/byb";
import s from "./style.module.css";

/** Round pink tick over a chosen tile. */
export function CheckMark({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 43 43" fill="none" aria-hidden="true">
      <path d="M8.93 20.41l8.97 6.95 15.6-12.84" strokeWidth="4" stroke="currentColor" />
      <circle cx="21.22" cy="21.22" r="19.22" strokeWidth="4" stroke="currentColor" />
    </svg>
  );
}

interface ChoicesProps {
  choices: BybChoice[];
  selected: string[];
  onToggle: (id: string) => void;
  /** Radio (one) or checkbox (several). */
  multiple: boolean;
  legend: string;
  variant: "types" | "ages";
}

function Choices({ choices, selected, onToggle, multiple, legend, variant }: ChoicesProps) {
  return (
    <fieldset className={`${s.choices} ${s[variant]}`}>
      <legend className="visuallyHidden">{legend}</legend>
      {choices.map((c) => {
        const checked = selected.includes(c.id);
        return (
          <label key={c.id} className={`${s.choice} ${checked ? s.checked : ""}`}>
            <input
              className="visuallyHidden"
              type={multiple ? "checkbox" : "radio"}
              name={variant}
              checked={checked}
              onChange={() => onToggle(c.id)}
            />
            <span className={s.iconWrap}>
              <img className={s.icon} src={c.icon} alt="" />
              {checked && <CheckMark className={s.check} />}
            </span>
            <span className={s.label}>{c.label}</span>
            {c.detail && <span className={s.detail}>{c.detail}</span>}
          </label>
        );
      })}
    </fieldset>
  );
}

/** Build your buggy: buggy type(s), then the child's age, then the catalogue with those filters (?byb). */
export default function BuildYourBuggy() {
  const navigate = useNavigate();
  const [step, setStep] = useState<1 | 2>(1);
  const [types, setTypes] = useState<string[]>([]);
  const [age, setAge] = useState<string | null>(null);

  const toggleType = (id: string) =>
    setTypes((prev) => (prev.includes(id) ? prev.filter((t) => t !== id) : [...prev, id]));

  return (
    <>
      <h1 className="visuallyHidden">Bouw je buggy</h1>
      {step === 1 && (
        <div className={s.hero}>
          <img className={s.logo} src="/assets/byb/buggytheek-logo.svg" alt="Buggy Theek" />
        </div>
      )}
      <div className={s.body}>
        <Container className={s.layout}>
          {step === 1 ? (
            <>
              <Choices
                choices={BYB_TYPES}
                selected={types}
                onToggle={toggleType}
                multiple
                legend="Buggytype"
                variant="types"
              />
              <div className={s.text}>
                <h2 className={s.title}>Welk type buggy heeft u nodig?</h2>
                <p className={s.hint}>Klik op een of meer types om verder te gaan</p>
                <button
                  type="button"
                  className={`btn ${s.next}`}
                  disabled={!types.length}
                  onClick={() => setStep(2)}
                >
                  Volgende stap
                </button>
              </div>
            </>
          ) : (
            <>
              <Choices
                choices={BYB_AGES}
                selected={age ? [age] : []}
                onToggle={setAge}
                multiple={false}
                legend="Leeftijd van het (oudste) kind"
                variant="ages"
              />
              <div className={s.text}>
                <h2 className={s.title}>Wat is de leeftijd van uw kind(eren)</h2>
                <p className={s.hint}>Indien u meerdere kinderen heeft, selecteer de leeftijd van de oudste</p>
                <div className={s.actions}>
                  <button
                    type="button"
                    className={`btn ${s.next}`}
                    disabled={!age}
                    onClick={() => navigate(bybCatalogUrl(types, age))}
                  >
                    Toon mijn keuzes
                  </button>
                  <button type="button" className={s.back} onClick={() => setStep(1)}>
                    Vorige stap
                  </button>
                </div>
              </div>
            </>
          )}
        </Container>
      </div>
    </>
  );
}
