// Dutch labels for contract enums. Single source — every screen renders these.
import type { Buggy, BuggyColor, BuggyStatus, BuggyType, RentalStatus, Role, SeatType } from "@/api/types";

export const statusLabels: Record<BuggyStatus, string> = {
  beschikbaar: "Beschikbaar",
  gereserveerd: "Gereserveerd",
  uitgeleend: "Uitgeleend",
  te_inspecteren: "In inspectie",
  te_herstellen: "Te herstellen",
  in_reparatie: "In reparatie",
  af_te_schrijven: "Buiten gebruik",
  afgeschreven: "Afgeschreven",
  intake: "Intake",
};

export const rentalStatusLabels: Record<RentalStatus, string> = {
  gereserveerd: "Gereserveerd",
  klaar: "Klaar om op te halen",
  opgehaald: "Opgehaald",
  terug: "Terug, in inspectie",
  afgerond: "Afgerond",
  geannuleerd: "Geannuleerd",
};

/** Set by hand in the buggy form and repair list; the other statuses come from the werkplaats. */
export const MANUAL_STATUSES: BuggyStatus[] = ["beschikbaar", "te_herstellen", "in_reparatie"];

/** Scrapped buggies are deleted this many days after scrappedAt (Backend SCRAPPED_RETENTION_DAYS). */
export const SCRAPPED_RETENTION_DAYS = 14;

/** Date a scrapped buggy gets deleted, as "dd/mm/yyyy". */
export function deletedOn(scrappedAt: string): string {
  const date = new Date(new Date(scrappedAt).getTime() + SCRAPPED_RETENTION_DAYS * 86_400_000);
  return date.toLocaleDateString("nl-BE");
}

/** "Brand - Name", the admin title of a buggy. */
export function buggyTitle(buggy: Pick<Buggy, "brand" | "name">): string {
  return `${buggy.brand} - ${buggy.name}`;
}

export const roleLabels: Record<Role, string> = {
  admin: "Admin",
  technieker: "Medewerker",
  vrijwilliger: "Vrijwilliger",
};

// Public side (catalogue, product page): both repair statuses read as one.
export const publicStatusLabels: Record<BuggyStatus, string> = {
  ...statusLabels,
  te_herstellen: "In herstel",
  in_reparatie: "In herstel",
};

/** Dutch labels for the default types; admin-added types go through typeLabel(). */
export const typeLabels: Record<BuggyType, string> = {
  plooibuggy: "Plooibuggy",
  onderstel: "Onderstel",
  draagmand: "Draagmand",
  zitje: "Zitje",
};

/** Label for any buggy type: types are admin-managed, so an unknown name is shown capitalised. */
export function typeLabel(type: string): string {
  return (typeLabels as Record<string, string>)[type] ?? type.charAt(0).toUpperCase() + type.slice(1);
}

export const colorLabels: Record<BuggyColor, string> = {
  beige: "Beige",
  blauw: "Blauw",
  bruin: "Bruin",
  grijs: "Grijs",
  groen: "Groen",
  oranje: "Oranje",
  multi: "Multi",
};

/** Dot shown next to each colour name: a CSS background, set in css/consts/colours.css. */
export const colorSwatches: Record<BuggyColor, string> = {
  beige: "var(--buggy-colour-beige)",
  blauw: "var(--buggy-colour-blauw)",
  bruin: "var(--buggy-colour-bruin)",
  grijs: "var(--buggy-colour-grijs)",
  groen: "var(--buggy-colour-groen)",
  oranje: "var(--buggy-colour-oranje)",
  multi: "var(--buggy-colour-multi)",
};

export const seatTypeLabels: Record<SeatType, string> = {
  tegen_rijrichting: "Zitje, tegen rijrichting",
  met_rijrichting: "Zitje, met rijrichting",
  omkeerbaar: "Zitje kan beide kanten op (omkeerbare zitting)",
};

/** "Draagt tot" options; any other stored weight is still shown as-is. */
export const WEIGHT_OPTIONS = [15, 22];

export function formatWeight(kg: number): string {
  if (kg === 15) return "15 kg (± 3 jaar)";
  if (kg === 22) return "22 kg (± 4 jaar)";
  return `${kg} kg`;
}

// Chip colour per status — class names from css/cards.css (global).
export const statusChipClass: Record<BuggyStatus, string> = {
  beschikbaar: "chipGreen",
  gereserveerd: "chipYellow",
  uitgeleend: "chipYellow",
  te_inspecteren: "chipPink",
  te_herstellen: "chipPink",
  in_reparatie: "chipPink",
  af_te_schrijven: "chipPink",
  afgeschreven: "chipPink",
  intake: "chipPink",
};

// Wizard categories (Feature.category). Unknown names fall back to a capitalised raw id.
export const categoryLabels: Record<string, string> = {
  draagmand: "Draagmand",
  wielen: "Wielen",
  bekleding: "Bekleding",
  vervoer: "Vervoer",
};

export function categoryLabel(category: string): string {
  return categoryLabels[category] ?? category.charAt(0).toUpperCase() + category.slice(1);
}

// Periods are always shown in months, so 12 reads "Tot 12 maanden" (not "Tot 1 jaar").
export function formatRentalMonths(months: number): string {
  if (months === 1) return "Tot 1 maand";
  return `Tot ${months} maanden`;
}

/**
 * Product page "Specificaties": every public spec of a buggy as [label, value].
 * Empty specs (no model, colour, seat type, weight) are left out.
 */
export function buggySpecs(buggy: Pick<Buggy, "type" | "brand" | "model" | "color" | "seatType" | "maxWeightKg" | "maxRentalMonths" | "isNew">): [string, string][] {
  const specs: [string, string | null][] = [
    ["Type", buggy.type ? typeLabel(buggy.type) : null],
    ["Merk", buggy.brand || null],
    ["Model", buggy.model || null],
    ["Kleur", buggy.color ? colorLabels[buggy.color] : null],
    ["Zitje", buggy.seatType ? seatTypeLabels[buggy.seatType] : null],
    ["Max gewicht", buggy.maxWeightKg > 0 ? formatWeight(buggy.maxWeightKg) : null],
    ["Huurtermijn", buggy.maxRentalMonths > 0 ? formatRentalMonths(buggy.maxRentalMonths) : null],
    ["Staat", buggy.isNew ? "Nieuw" : "Pre-loved"],
  ];
  return specs.filter((spec): spec is [string, string] => !!spec[1]);
}
