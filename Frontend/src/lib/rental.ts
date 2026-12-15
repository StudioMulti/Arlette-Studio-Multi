// Rental period and cart helpers.
import type { Settings } from "@/api/types";
import { isEmail } from "./email";
import { addMonths, daysBetween, formatEuros, minStartDate } from "./format";

/** Average price per month, shown to volunteers. */
export function monthlyPrice(pricePerDay: number): number {
  return Math.round(((pricePerDay * 365) / 12) * 100) / 100;
}

/**
 * Price of one rental period: pricePerDay × days.
 * Same as Backend/src/constants/rental.js → rentalPrice; keep both in sync.
 */
export function rentalPrice(pricePerDay: number, startDate: string, months: number) {
  const days = daysBetween(startDate, addMonths(startDate, months));
  return { days, total: Math.round(pricePerDay * days * 100) / 100 };
}

/** Days in the shortest month: the "Vanaf" monthly price on the product page. */
const SHORTEST_MONTH_DAYS = 28;

/** "Vanaf €7/maand": the lowest price of one month. */
export function monthlyFromLabel(pricePerDay: number): string {
  return `Vanaf ${formatEuros(pricePerDay * SHORTEST_MONTH_DAYS)}/maand`;
}

// Rental period limits. Keep Backend/src/constants/rental.js in sync.
// The period is picked in whole months; MIN may be raised later.
export const MIN_RENTAL_MONTHS = 1;

const isLeap = (y: number) => (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;

/** Days from a to b without 29 February, so 12 months is always 365 days. Same as the backend. */
export function rentalLength(a: string, b: string): number {
  let leapDays = 0;
  for (let y = Number(a.slice(0, 4)); y <= Number(b.slice(0, 4)); y++) {
    const leapDay = `${y}-02-29`;
    if (isLeap(y) && leapDay >= a && leapDay < b) leapDays++;
  }
  return daysBetween(a, b) - leapDays;
}

/**
 * Month counts a buggy can be rented for from startDate: MIN_RENTAL_MONTHS up to the buggy's
 * own maxRentalMonths, as long as the period stays within maxRentalDays ("Max huurtermijn" as stored
 * in Overzicht Website). Pass Infinity while the settings are still loading.
 */
export function rentalMonthOptions(buggyMax: number, startDate: string, maxRentalDays: number): number[] {
  const months: number[] = [];
  for (let n = MIN_RENTAL_MONTHS; n <= buggyMax; n++) {
    if (rentalLength(startDate, addMonths(startDate, n)) > maxRentalDays) break;
    months.push(n);
  }
  return months;
}

/** The allowed month count closest to the preferred one (options are consecutive); 0 when none. */
export function clampMonths(preferred: number, options: number[]): number {
  if (!options.length) return 0;
  return Math.min(Math.max(preferred, options[0]), options[options.length - 1]);
}

/**
 * Pickable start dates: today + bufferDays up to today + maxBufferDays (how far ahead a rental may
 * start, default 16 weeks). No upper limit only while the settings are still loading.
 */
export function startDateRange(settings: Pick<Settings, "bufferDays" | "maxBufferDays"> | null) {
  return {
    min: minStartDate(settings?.bufferDays ?? 0),
    max: settings ? minStartDate(settings.maxBufferDays) : undefined,
  };
}

/** Header cart badge: nothing when empty, the count up to 10, then "+10". */
export function cartBadgeLabel(count: number): string {
  if (count <= 0) return "";
  return count > 10 ? "+10" : String(count);
}

/** Rental length for a select option: "1 maand", "3 maanden", "12 maanden". */
export function formatMonths(months: number): string {
  return months === 1 ? "1 maand" : `${months} maanden`;
}

// Same rule as the backend (Backend/src/utils/validate.js), typed with spaces
const PHONE = /^\+\d{2} \d{3} \d{2} \d{2} \d{2}$/;

/** Client-side check of the shared contact details; keys match the API's field errors. */
export function contactErrors(c: { contactName: string; email: string; phone: string }): Record<string, string> {
  const errors: Record<string, string> = {};
  if (!c.contactName.trim()) errors.contactName = "Naam is verplicht";
  if (!isEmail(c.email)) errors.email = "Ongeldig e-mailadres";
  if (!PHONE.test(c.phone.trim())) errors.phone = "Gebruik +yy xxx xx xx xx";
  return errors;
}
