import { api } from "./client";
import type { BelowMinimumBuggy, Promises, RentalOverTerm, Settings } from "./types";

export function getSettings(): Promise<Settings> {
  return api<Settings>("/api/settings");
}

export function updateSettings(settings: Settings): Promise<Settings> {
  return api<Settings>("/api/settings", { method: "PUT", json: settings });
}

export function getRentalsOverTerm(days: number): Promise<RentalOverTerm[]> {
  return api<RentalOverTerm[]>(`/api/settings/rentals-over-term?days=${days}`);
}

/** The admin confirms the minimum price is still right (yearly check). */
export function confirmMinimumPrice(): Promise<Settings> {
  return api<Settings>("/api/settings/minimum-price/checked", { method: "POST" });
}

export function getBuggiesBelowMinimum(price: number): Promise<BelowMinimumBuggy[]> {
  return api<BelowMinimumBuggy[]>(`/api/settings/below-minimum-price?price=${price}`);
}

/** "Waarom kiezen voor de Buggytheek" on the product page: texts in order, and the admin's own icon (null = checkmark). */
export function getPromises(): Promise<Promises> {
  return api<Promises>("/api/promises");
}

export function updatePromises(texts: string[]): Promise<Promises> {
  return api<Promises>("/api/promises", { method: "PUT", json: texts });
}

/** Replaces the checkmark with an SVG (its source text). */
export function uploadPromiseIcon(svg: string): Promise<Promises> {
  return api<Promises>("/api/promises/icon", { method: "PUT", json: { svg } });
}

/** Back to the built-in checkmark. */
export function resetPromiseIcon(): Promise<Promises> {
  return api<Promises>("/api/promises/icon", { method: "DELETE" });
}

/** Limits the backend checks (constants/settings.js). */
export const MAX_PROMISES = 6;
export const MAX_PROMISE_LENGTH = 200;
export const MAX_PROMISE_ICON_BYTES = 50 * 1024;
