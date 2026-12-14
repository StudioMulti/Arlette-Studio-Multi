import { useEffect, useState, type SyntheticEvent } from "react";
import { useNavigate } from "react-router-dom";
import {
  getBuggiesBelowMinimum,
  getRentalsOverTerm,
  getSettings,
  getTheme,
  updateSettings,
  updateTheme,
} from "@/api";
import type { BelowMinimumBuggy, RentalOverTerm, Settings, Theme } from "@/api/types";
import BackButton from "@/components/BackButton";
import Container from "@/components/Container";
import FormField from "@/components/FormField";
import InfoTip from "@/components/InfoTip";
import Modal from "@/components/Modal";
import ErrorText from "@/components/ErrorText";
import SubmitButton from "@/components/SubmitButton";
import { useTheme } from "@/context/ThemeProvider";
import { useApi } from "@/hooks/useApi";
import { formatEuros } from "@/lib/format";
import { useFormSubmit } from "@/hooks/useFormSubmit";
import { useOnChange } from "@/hooks/useOnChange";
import { DISCARD, useConfirm } from "@/hooks/useConfirm";
import BrandManager from "./BrandManager";
import TypeManager from "./TypeManager";
import FeatureManager from "./FeatureManager";
import BabytheekManager from "./BabytheekManager";
import MailTemplateManager from "./MailTemplateManager";
import PromiseManager from "./PromiseManager";
import s from "./style.module.css";

const formatDay = (iso: string): string => new Date(`${iso.slice(0, 10)}T00:00:00`).toLocaleDateString("nl-BE");

// The seven "Website-Kleuren" (order = Figma order): name after what the colour is used for,
// plus where it shows up. Keep in sync with THEME_VAR_MAP (ThemeProvider) and css/consts/colours.css.
const THEME_FIELDS: [keyof Theme, string, string][] = [
  ["background1", "Paginakleur", "De achtergrond van elke pagina, ook van invulvelden. Ook de tekstkleur in de voettekst."],
  ["background2", "Donkere vlakken", "Donkere vlakken: het uitlegpaneel in de wizard \"Wat zijn uw noden?\", de lijnen naar de onderdelen van de buggy en de teller in het fotoalbum."],
  ["textOnBackground1", "Tekstkleur", "De gewone tekst op de pagina, iconen en de achtergrond van de voettekst."],
  ["textOnBackground2", "Tekst op donkere vlakken", "Tekst op de donkere vlakken (zie \"Donkere vlakken\")."],
  ["textOnButton", "Tekst op knoppen", "Tekst op knoppen en op de tellers (winkelwagen, actieve filters)."],
  ["accent1", "Knoppen en accenten", "Knoppen, badges (\"Pre-loved\", tellers), aangevinkte vakjes, schuifbalken en foutmeldingen."],
  ["accent2", "Randen en keuzes", "Randen van invulvelden, gekozen keuzeknoppen, statuslabels en de banner \"Klaar voor het volgende avontuur?\"."],
];

// Empty input is kept as NaN; required blocks saving
const parseNumber = (value: string): number => (value === "" ? NaN : Number(value));
const numberValue = (n: number | undefined): number | "" => (n === undefined || Number.isNaN(n) ? "" : n);

/** Side menu: one entry per block on the page (the id of its wrapper). */
const SECTIONS: { id: string; label: string }[] = [
  { id: "instellingen", label: "Instellingen" },
  { id: "kleuren", label: "Kleuren" },
  { id: "beloftes", label: "Beloftes" },
  { id: "merken", label: "Merken" },
  { id: "types", label: "Types" },
  { id: "kenmerken", label: "Kenmerken" },
  { id: "babytheken", label: "Babytheken" },
  { id: "emails", label: "E-mails" },
];

const SECTION_IDS = SECTIONS.map((section) => section.id);

/** The section nearest the top of the screen, for the side menu's highlight. */
function useActiveSection(ids: string[]): string {
  const [active, setActive] = useState(ids[0]);
  useEffect(() => {
    const update = (): void => {
      // The last section whose top has passed the line under the sticky header
      let current = ids[0];
      for (const id of ids) {
        const el = document.getElementById(id);
        if (el && el.getBoundingClientRect().top <= 160) current = id;
      }
      // At the bottom of the page the last short sections can never reach the line
      if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4) current = ids[ids.length - 1];
      setActive(current);
    };
    update();
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => {
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, [ids]);
  return active;
}

/** "Overzicht website": instellingen, 7 kleuren, beloftes, merken, types, kenmerken, babytheken, e-mails. Side menu jumps to each. */
export default function AdminWebsite() {
  const active = useActiveSection(SECTION_IDS);
  const navigate = useNavigate();
  const { confirm, dialog } = useConfirm();
  const { refresh: refreshTheme } = useTheme();

  const {
    data: loadedSettings,
    error: settingsError,
    loading: settingsLoading,
  } = useApi<Settings>(() => getSettings(), []);
  const {
    data: loadedTheme,
    error: themeError,
    loading: themeLoading,
  } = useApi<Theme>(() => getTheme(), []);

  const [settings, setSettings] = useState<Settings | null>(null);
  const [theme, setTheme] = useState<Theme | null>(null);
  const { saving, generalError, submit: run } = useFormSubmit();
  const [saved, setSaved] = useState(false);

  // Sync local form state when the server data arrives (state adjustment
  // during render, per react.dev/learn/you-might-not-need-an-effect).
  useOnChange(loadedSettings, (next) => next && setSettings(next));
  useOnChange(loadedTheme, (next) => next && setTheme(next));

  // Buggies that saving would raise to the new minimum
  const pendingMinimum = settings?.minimumPrice ?? 0;
  const priceChanged =
    settings !== null && loadedSettings !== null && pendingMinimum > (loadedSettings.minimumPrice ?? 0);
  const { data: belowMinimum } = useApi<BelowMinimumBuggy[]>(
    () => (priceChanged ? getBuggiesBelowMinimum(pendingMinimum) : Promise.resolve([])),
    [priceChanged, pendingMinimum],
  );
  const affected = priceChanged ? (belowMinimum ?? []) : [];

  // Running rentals longer than a shorter new term: they keep their period, only new orders are limited
  const pendingTerm = settings?.maxRentalDays ?? 0;
  const termShortened =
    settings !== null && loadedSettings !== null && Number.isInteger(pendingTerm) && pendingTerm < loadedSettings.maxRentalDays;
  const { data: overTerm } = useApi<RentalOverTerm[]>(
    () => (termShortened ? getRentalsOverTerm(pendingTerm) : Promise.resolve([])),
    [termShortened, pendingTerm],
  );
  const longRentals = termShortened ? (overTerm ?? []) : [];

  const dirty =
    (settings !== null &&
      loadedSettings !== null &&
      (settings.bufferDays !== loadedSettings.bufferDays ||
        settings.maxBufferDays !== loadedSettings.maxBufferDays ||
        settings.maxRentalDays !== loadedSettings.maxRentalDays ||
        settings.minimumPrice !== loadedSettings.minimumPrice ||
        settings.arletteEmail !== loadedSettings.arletteEmail)) ||
    (theme !== null &&
      loadedTheme !== null &&
      JSON.stringify(theme) !== JSON.stringify(loadedTheme));

  const [confirming, setConfirming] = useState(false);

  const submit = (e: SyntheticEvent): void => {
    e.preventDefault();
    if (affected.length || longRentals.length) setConfirming(true);
    else void save();
  };

  const save = async (): Promise<void> => {
    setConfirming(false);
    if (!settings || !theme) return;
    setSaved(false);
    await run(async () => {
      const [newSettings, newTheme] = await Promise.all([
        updateSettings(settings),
        updateTheme(theme),
      ]);
      setSettings(newSettings);
      setTheme(newTheme);
      refreshTheme(); // apply the new colours to the whole site immediately
      setSaved(true);
    });
  };

  const cancel = async (): Promise<void> => {
    if (dirty && !(await confirm(DISCARD))) return;
    navigate("/admin");
  };

  return (
    <div>
      {dialog}
      <Container>
        <div className={s.layout}>
        {/* Title in line with the content column; "Terug" lives in the sticky menu (here only on small screens) */}
        <header className={s.heading}>
          <span className={s.headingBack}><BackButton label="Terug" /></span>
          <h1>Overzicht website</h1>
        </header>

        <nav className={s.sideNav} aria-label="Onderdelen van deze pagina">
          <span className={s.navBack}><BackButton label="Terug" /></span>
          <ul>
            {SECTIONS.map(({ id, label }) => (
              <li key={id}>
                <a
                  href={`#${id}`}
                  // Scroll without a history entry: a hash entry would make "Terug" step through sections and hide it
                  onClick={(e) => {
                    e.preventDefault();
                    document.getElementById(id)?.scrollIntoView({ behavior: "smooth" });
                  }}
                  aria-current={active === id ? "location" : undefined}>
                  {label}
                </a>
              </li>
            ))}
          </ul>
        </nav>

        <div className={s.content}>
        <div className={s.block}>

        <ErrorText className={s.message}>{settingsError ?? themeError}</ErrorText>
        {(settingsLoading || themeLoading) && <p className={s.message} role="status">Laden…</p>}

        {settings && theme && (
          <form className={s.form} onSubmit={submit}>
            <fieldset className={s.section} id="instellingen">
              <legend>Instellingen</legend>
              <FormField
                label="Minimum buffer (dagen)"
                hint="Hoeveel dagen er minstens zitten tussen vandaag en de eerste dag dat een buggy kan starten. Zo is er tijd om hem klaar te zetten."
                type="number"
                min={0}
                required
                value={numberValue(settings.bufferDays)}
                onChange={(e) => setSettings({ ...settings, bufferDays: parseNumber(e.target.value) })}
              />
              <FormField
                label="Maximum buffer (dagen)"
                hint="Hoe ver vooruit een huur mag starten, gerekend vanaf vandaag. Moet minstens even groot zijn als de minimum buffer."
                type="number"
                min={0}
                required
                value={numberValue(settings.maxBufferDays)}
                onChange={(e) => setSettings({ ...settings, maxBufferDays: parseNumber(e.target.value) })}
              />
              <FormField
                label="Minimumprijs per dag (€)"
                hint="De laagste dagprijs die een buggy mag hebben. Verhoogt u hem, dan worden buggy’s die goedkoper zijn mee verhoogd (u krijgt eerst een lijst te zien)."
                type="number"
                min={0}
                step="0.01"
                required
                value={numberValue(settings.minimumPrice)}
                onChange={(e) => setSettings({ ...settings, minimumPrice: parseNumber(e.target.value) })}
              />
              <FormField
                label="Max. huurtermijn (dagen)"
                hint="De langste huurperiode in dagen. In de winkelwagen kunt u enkel een aantal maanden kiezen dat hierin past."
                type="number"
                min={0}
                required
                value={numberValue(settings.maxRentalDays)}
                onChange={(e) => setSettings({ ...settings, maxRentalDays: parseNumber(e.target.value) })}
              />
              <FormField
                label="E-mailadres Arlette"
                hint="Krijgt samen met de babytheek de e-mails over elke reservatie: nieuw, opgehaald, terug en geannuleerd. Leeg laten = Arlette krijgt geen e-mails."
                type="email"
                value={settings.arletteEmail ?? ""}
                onChange={(e) => setSettings({ ...settings, arletteEmail: e.target.value })}
              />
            </fieldset>

            <fieldset className={s.section} id="kleuren">
              <legend>Kleuren</legend>
              <div className={s.colours}>
                {THEME_FIELDS.map(([key, label, hint]) => (
                  <div className={s.colour} key={key}>
                    <span className={s.colourLabel}>
                      <label htmlFor={`colour-${key}`}>{label}</label>
                      <InfoTip text={hint} label={label} />
                    </span>
                    <input
                      id={`colour-${key}`}
                      type="color"
                      value={theme[key]}
                      onChange={(e) => setTheme({ ...theme, [key]: e.target.value })}
                    />
                  </div>
                ))}
              </div>
            </fieldset>

            <ErrorText className={s.message}>{generalError}</ErrorText>
            <div className={s.status} role="status">
              {saved && !generalError && <p className={s.saved}>Opgeslagen.</p>}
            </div>

            <div className={s.actions}>
              <SubmitButton busy={saving} disabled={!dirty}>
                Opslaan
              </SubmitButton>
              <button className="btn btnOutline" type="button" onClick={() => void cancel()}>
                Annuleren
              </button>
            </div>
          </form>
        )}

        {confirming && settings && (
          <Modal
            title={affected.length ? "Buggyprijzen verhogen" : "Kortere huurtermijn"}
            icon={<WarningIcon />}
            onClose={() => setConfirming(false)}
          >
            {affected.length > 0 && (<>
            <div className={s.danger} role="alert">
              <p>
                Let op: {affected.length === 1 ? "1 buggy zit" : `${affected.length} buggy’s zitten`} onder de nieuwe minimumprijs.
                Bij het opslaan wordt {affected.length === 1 ? "zijn" : "hun"} prijs per dag verhoogd naar {formatEuros(pendingMinimum)}.
                Dit kan niet ongedaan gemaakt worden.
              </p>
            </div>
            <ul className={s.affected}>
              {affected.map((b) => (
                <li key={b.id}>
                  {b.name} ({b.code}): {formatEuros(b.pricePerDay)} → {formatEuros(pendingMinimum)}
                </li>
              ))}
            </ul>
            </>)}
            {longRentals.length > 0 && (<>
            <div className={s.danger} role="alert">
              <p>
                {longRentals.length === 1 ? "1 lopende reservatie duurt" : `${longRentals.length} lopende reservaties duren`} langer dan de nieuwe termijn van {pendingTerm} dagen.
                Die blijven zoals ze zijn; alleen nieuwe reservaties worden beperkt.
              </p>
            </div>
            <ul className={s.affected}>
              {longRentals.map((r) => (
                <li key={r.id}>
                  {r.buggy.name} ({r.buggy.code}), {r.contactName}: {formatDay(r.startDate)} – {formatDay(r.endDate)}
                </li>
              ))}
            </ul>
            </>)}
            <div className={s.confirmActions}>
              <button className="btn btnOutline" type="button" onClick={() => setConfirming(false)}>
                Annuleren
              </button>
              <button className="btn" type="button" onClick={() => void save()}>
                {affected.length ? "Prijzen verhogen en opslaan" : "Opslaan"}
              </button>
            </div>
          </Modal>
        )}

        </div>

        <div className={s.block} id="beloftes"><PromiseManager /></div>
        <div className={s.block} id="merken"><BrandManager /></div>
        <div className={s.block} id="types"><TypeManager /></div>
        <div className={s.block} id="kenmerken"><FeatureManager /></div>
        <div className={s.block} id="babytheken"><BabytheekManager /></div>
        <div className={s.block} id="emails"><MailTemplateManager /></div>
        </div>
        </div>
      </Container>
    </div>
  );
}

/** Pink circled exclamation mark. */
function WarningIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" aria-hidden="true">
      <circle cx="12" cy="12" r="10" />
      <path d="M12 7v6M12 17h.01" />
    </svg>
  );
}
