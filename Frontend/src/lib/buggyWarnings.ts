import type { Buggy } from "@/api/types";

/** Fields a buggy fiche should have; the dashboard warns while one is empty. Colour has its own banner. */
const CHECKS: [label: string, missing: (b: Buggy) => boolean][] = [
  ["foto", (b) => b.images.length === 0],
  ["zitrichting", (b) => b.seatType === null],
  ["omschrijving", (b) => !b.description.trim()],
];

/** What a buggy's fiche is missing, e.g. ["foto", "omschrijving"]; [] = complete. */
export const missingInfo = (buggy: Buggy): string[] =>
  CHECKS.filter(([, missing]) => missing(buggy)).map(([label]) => label);

/** Buggies that still count: scrapped ones are going away, no use completing them. */
export const activeBuggies = (buggies: Buggy[]): Buggy[] => buggies.filter((b) => b.status !== "afgeschreven");

/** The minimum price is due for its yearly check: never checked, or more than a year ago. */
export function minimumPriceCheckDue(checkedAt: string | null | undefined, today = new Date()): boolean {
  if (!checkedAt) return true;
  const yearAgo = new Date(today);
  yearAgo.setFullYear(yearAgo.getFullYear() - 1);
  return checkedAt < yearAgo.toISOString().slice(0, 10);
}
