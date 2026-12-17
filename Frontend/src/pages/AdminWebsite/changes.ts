import type { Settings, Theme } from "@/api/types";

/** The fields of "Instellingen": the form's labels, also named in the unsaved-changes popup. */
export const SETTING_LABELS = {
  bufferDays: "Minimum buffer (dagen)",
  maxBufferDays: "Maximum buffer (dagen)",
  minimumPrice: "Minimumprijs per dag (€)",
  maxRentalDays: "Max. huurtermijn (dagen)",
  arletteEmail: "E-mailadres Arlette",
} as const satisfies Partial<Record<keyof Settings, string>>;

/** The seven website colours, named after what each is used for. */
export const THEME_LABELS: Record<keyof Theme, string> = {
  background1: "Paginakleur",
  background2: "Donkere vlakken",
  textOnBackground1: "Tekstkleur",
  textOnBackground2: "Tekst op donkere vlakken",
  textOnButton: "Tekst op knoppen",
  accent1: "Knoppen en accenten",
  accent2: "Randen en keuzes",
};

/** Labels of the fields that differ between the form and what is stored. */
function changedLabels<K extends string>(
  labels: Record<K, string>,
  form: Partial<Record<NoInfer<K>, unknown>> | null,
  stored: Partial<Record<NoInfer<K>, unknown>> | null,
): string[] {
  if (!form || !stored) return [];
  return (Object.keys(labels) as K[])
    .filter((key) => (form[key] ?? "") !== (stored[key] ?? ""))
    .map((key) => labels[key]);
}

/** One line per section with unsaved edits: "Instellingen: Minimumprijs per dag (€)". */
export function websiteChanges(
  settings: Settings | null,
  storedSettings: Settings | null,
  theme: Theme | null,
  storedTheme: Theme | null,
): string[] {
  const sections: [string, string[]][] = [
    ["Instellingen", changedLabels(SETTING_LABELS, settings, storedSettings)],
    ["Kleuren", changedLabels(THEME_LABELS, theme, storedTheme)],
  ];
  return sections.filter(([, fields]) => fields.length).map(([name, fields]) => `${name}: ${fields.join(", ")}`);
}
