// Build your buggy (BYB, Figma section "byb"): the wizard's choices, as catalogue filter values.
import type { BuggyFilters } from "@/api/buggies";
import { encodeFilters } from "@/lib/filters";

export interface BybChoice {
  /** BuggyCategory key / AGE_OPTIONS id it sets. */
  id: string;
  label: string;
  /** Second line under the label (ages: the weight). */
  detail?: string;
  icon: string;
}

const ICONS = "/assets/byb";

/** Step 1, "Welk type buggy heb je nodig?": one or more. Fixed: types an admin adds are only in the filter. */
export const BYB_TYPES: BybChoice[] = [
  { id: "draagmand_onderstel", label: "Plooibuggy (draagmand)", icon: `${ICONS}/type-draagmand.svg` },
  { id: "plooibuggy", label: "Plooibuggy (zitje)", icon: `${ICONS}/type-zitje.svg` },
  { id: "duo_tandem", label: "Tandem / een achter elkaar", icon: `${ICONS}/type-tandem.svg` },
  { id: "duo_mand_zitje", label: "Duobuggy (zitje + draagmand)", icon: `${ICONS}/type-duo-mand-zitje.svg` },
  { id: "duo_manden", label: "Duobuggy (draagmand x2)", icon: `${ICONS}/type-duo-manden.svg` },
  { id: "duo_zitjes", label: "Duobuggy (zitje x2)", icon: `${ICONS}/type-duo-zitjes.svg` },
];

/** Step 2, "Wat is de leeftijd van je kind(eren)?": one (the oldest child). */
export const BYB_AGES: BybChoice[] = [
  { id: "0-8m", label: "0-8 maanden", detail: "0 kg - 15 kg", icon: `${ICONS}/age-0-8m.svg` },
  { id: "8-18m", label: "8-18 maanden", detail: "15 kg - 22 kg", icon: `${ICONS}/age-8-18m.svg` },
  { id: "18m-4j", label: "18 maanden - 4 jaar", detail: "15 kg - 22 kg", icon: `${ICONS}/age-18m-4j.svg` },
  { id: "0-4j", label: "0-4 jaar", detail: "0 kg - 22 kg", icon: `${ICONS}/age-0-4j.svg` },
];

export const BYB_PATH = "/bouw-je-buggy";

/** Catalogue URL for the wizard's choices, flagged as BYB. */
export function bybCatalogUrl(types: string[], age: string | null): string {
  const filters: BuggyFilters = { types, byb: true };
  if (age) filters.ages = [age];
  return `/catalogus?${encodeFilters(filters)}`;
}
