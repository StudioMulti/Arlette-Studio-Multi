// URL search-param codec for the catalogue filters (FilterPanel state lives in the URL).
import type { Buggy, BuggyColor, BuggyStatus } from "@/api/types";
import type { BuggyFilters } from "@/api/buggies";
import { colorLabels, statusLabels } from "@/lib/labels";

// Every status: the backend decides which ones a user may see.
const STATUSES = Object.keys(statusLabels) as BuggyStatus[];

export const COLORS = Object.keys(colorLabels) as BuggyColor[];
/** Kleur filter value for buggies without a colour (admin: to find and fix them). */
export const NO_COLOR = "geen";

/** One checkbox of a fixed filter section, with the test a buggy must pass. */
export interface FilterOption {
  id: string;
  label: string;
  test: (buggy: Buggy) => boolean;
}

const isType = (type: string) => (buggy: Buggy) => buggy.type === type;
// No buggy type in the data matches these designs (yet): they always count 0.
const noData = () => false;

/** "Onderdeel". A plooibuggy is the only complete (one-piece) type the data has. */
export const PART_OPTIONS: FilterOption[] = [
  { id: "compleet", label: "Complete kinderwagen uit één stuk", test: isType("plooibuggy") },
  { id: "onderstel", label: "Onderstel", test: isType("onderstel") },
  { id: "draagmand", label: "Draagmand", test: isType("draagmand") },
  { id: "zitje", label: "Zitje", test: isType("zitje") },
];

/** "Type". Only "Plooibuggy" exists as a buggy type; the combinations do not. */
export const TYPE_OPTIONS: FilterOption[] = [
  { id: "plooibuggy", label: "Plooibuggy", test: isType("plooibuggy") },
  { id: "draagmand_onderstel", label: "Draagmand + onderstel", test: noData },
  { id: "zitje_onderstel", label: "Zitje + onderstel", test: noData },
  { id: "duo_zitjes", label: "Duobuggy (2 zitjes)", test: noData },
  { id: "duo_manden", label: "Duobuggy (2 manden)", test: noData },
  { id: "duo_mand_zitje", label: "Duobuggy (mand + zitje)", test: noData },
  { id: "duo_tandem", label: "Duobuggy (tandem / achter elkaar)", test: noData },
];

const isDuo = (buggy: Buggy) =>
  TYPE_OPTIONS.some((o) => o.id.startsWith("duo_") && o.test(buggy));

/** "Aantal kinderen": a duobuggy carries two. */
export const CHILDREN_OPTIONS: FilterOption[] = [
  { id: "1", label: "1 kind", test: (b) => !isDuo(b) },
  { id: "2", label: "2 kinderen", test: isDuo },
];

/** "Leeftijd en gewicht", matched on the weight in each label (Buggy.maxWeightKg). */
export const AGE_OPTIONS: FilterOption[] = [
  { id: "0-8m", label: "0-8 maanden (tot 15 kg)", test: (b) => b.maxWeightKg === 15 },
  { id: "8-18m", label: "8-18 maanden (tot 22 kg)", test: (b) => b.maxWeightKg === 22 },
  { id: "18m-4j", label: "18 maanden - 4 jaar (tot 22 kg)", test: (b) => b.maxWeightKg === 22 },
  { id: "0-4j", label: "0-4 jaar (tot 22 kg)", test: (b) => b.maxWeightKg === 22 },
];

/** URL flag: the filters come from the Build your buggy wizard (`?byb`). */
export const BYB_PARAM = "byb";

/** Array-valued filters FilterPanel toggles one value of. */
export type ListFilterKey = "status" | "brands" | "colors" | "parts" | "types" | "children" | "ages";

// Filters the browser applies (BuggyFilters key -> URL param, valid values).
const LOCAL_LISTS = {
  brands: { param: "merk", options: null },
  colors: { param: "kleur", options: [...COLORS, NO_COLOR] },
  parts: { param: "onderdeel", options: PART_OPTIONS.map((o) => o.id) },
  types: { param: "type", options: TYPE_OPTIONS.map((o) => o.id) },
  children: { param: "kinderen", options: CHILDREN_OPTIONS.map((o) => o.id) },
  ages: { param: "leeftijd", options: AGE_OPTIONS.map((o) => o.id) },
} as const satisfies Record<string, { param: string; options: readonly string[] | null }>;

type LocalListKey = keyof typeof LOCAL_LISTS;
const LOCAL_KEYS = Object.keys(LOCAL_LISTS) as LocalListKey[];

const OPTIONS_BY_KEY: Record<"parts" | "types" | "children" | "ages", FilterOption[]> = {
  parts: PART_OPTIONS,
  types: TYPE_OPTIONS,
  children: CHILDREN_OPTIONS,
  ages: AGE_OPTIONS,
};

/**
 * How many of the set filter sections the buggy fails (merk, kleur, onderdeel, ...:
 * the ones the backend does not know). Several values in one section: any may match.
 */
export function failedListFilters(buggy: Buggy, filters: BuggyFilters): number {
  let failed = 0;
  if (filters.brands?.length && !filters.brands.includes(buggy.brand)) failed++;
  if (filters.colors?.length && !filters.colors.includes(buggy.color ?? NO_COLOR)) failed++;
  for (const key of Object.keys(OPTIONS_BY_KEY) as (keyof typeof OPTIONS_BY_KEY)[]) {
    const ids = filters[key];
    if (ids?.length && !OPTIONS_BY_KEY[key].some((o) => ids.includes(o.id) && o.test(buggy))) failed++;
  }
  return failed;
}

/** Passes every set filter section (sections combine with AND). */
export function matchesListFilters(buggy: Buggy, filters: BuggyFilters): boolean {
  return failedListFilters(buggy, filters) === 0;
}

/** URL -> filters. Unknown or invalid values are dropped silently. */
export function parseFilters(params: URLSearchParams): BuggyFilters {
  const filters: BuggyFilters = {};

  const q = params.get("q")?.trim();
  if (q) filters.q = q;

  const status = params.getAll("status").filter((s): s is BuggyStatus =>
    (STATUSES as string[]).includes(s),
  );
  if (status.length) filters.status = status;

  const zone = params.get("zone")?.trim();
  if (zone) filters.zone = zone;

  if (params.has(BYB_PARAM)) filters.byb = true;

  for (const key of LOCAL_KEYS) {
    const { param, options } = LOCAL_LISTS[key];
    const values = params
      .getAll(param)
      .map((v) => v.trim())
      .filter((v) => v && (options === null || (options as readonly string[]).includes(v)));
    // The codec checks the values against each key's options above.
    if (values.length) (filters as Record<LocalListKey, string[]>)[key] = [...new Set(values)];
  }

  return filters;
}

/**
 * How many filters are set in the panel (the search text is not one of them).
 * Pass the panel's status labels to count status options instead of values:
 * "In herstel" (te_herstellen + in_reparatie) is one option.
 */
export function countActiveFilters(
  filters: BuggyFilters,
  statusLabels?: Partial<Record<BuggyStatus, string>>,
): number {
  const statuses = filters.status ?? [];
  const statusCount = statusLabels
    ? new Set(statuses.map((st) => statusLabels[st] ?? st)).size
    : statuses.length;
  return (
    statusCount +
    (filters.zone ? 1 : 0) +
    LOCAL_KEYS.reduce((sum, key) => sum + (filters[key]?.length ?? 0), 0)
  );
}

/** Filters -> URL params. Defaults are omitted to keep URLs short. */
export function encodeFilters(filters: BuggyFilters): URLSearchParams {
  const params = new URLSearchParams();
  if (filters.q) params.set("q", filters.q);
  for (const status of filters.status ?? []) params.append("status", status);
  if (filters.zone) params.set("zone", filters.zone);
  for (const key of LOCAL_KEYS) {
    for (const value of filters[key] ?? []) params.append(LOCAL_LISTS[key].param, value);
  }
  if (filters.byb) params.set(BYB_PARAM, "");
  return params;
}
