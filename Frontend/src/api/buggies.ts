import { api } from "./client";
import type { Brand, Buggy, BuggyCategory, BuggyColor, BuggyInput, BuggyStatus, BuggyTypeEntry, InspectionInput } from "./types";

/** Query params of GET /api/buggies — all optional, combinable. */
export interface BuggyFilters {
  q?: string;
  status?: BuggyStatus[];      // repeatable `status` param
  zone?: string;
  all?: boolean;               // staff only: every status (admin buggy list)
  // Not sent: the backend has no query params for these. Applied in the
  // browser with matchesListFilters (lib/filters).
  brands?: string[];           // Buggy.brand
  colors?: (BuggyColor | "geen")[]; // "geen": no colour set (admin only)
  parts?: string[];            // Buggy.type ("Onderdeel")
  types?: string[];            // BuggyCategory keys ("Type buggy")
  children?: string[];         // CHILDREN_OPTIONS ids ("Aantal kinderen")
  ages?: string[];             // AGE_OPTIONS ids ("Leeftijd van het kind")
  byb?: boolean;               // set up with the Build your buggy wizard (catalogue shows "Bekijk ook")
}

export function getBuggies(filters: BuggyFilters = {}): Promise<Buggy[]> {
  const params = new URLSearchParams();
  if (filters.q) params.set("q", filters.q);
  for (const status of filters.status ?? []) params.append("status", status);
  if (filters.zone) params.set("zone", filters.zone);
  if (filters.all) params.set("all", "true");
  const qs = params.toString();
  return api<Buggy[]>(`/api/buggies${qs ? `?${qs}` : ""}`);
}

/** Always from the server (no http cache): price and status change behind an open tab. */
export function getBuggy(id: number): Promise<Buggy> {
  return api<Buggy>(`/api/buggies/${id}`, { cache: "no-store" });
}

export function getRelatedBuggies(id: number): Promise<Buggy[]> {
  return api<Buggy[]>(`/api/buggies/${id}/related`);
}

/** "Past met": the buggies this one fits with (visible to the current user). */
export function getCompatibleBuggies(id: number): Promise<Buggy[]> {
  return api<Buggy[]>(`/api/buggies/${id}/compatible`);
}

export function getBrands(): Promise<Brand[]> {
  return api<Brand[]>("/api/brands");
}

/** `short` (3 chars, used in buggy codes) is derived by the backend when left out. */
export function createBrand(name: string, short?: string): Promise<Brand> {
  return api<Brand>("/api/brands", { method: "POST", json: short ? { name, short } : { name } });
}

/** Renames it on every buggy too. Leaving `short` out keeps the current one. */
export function updateBrand(id: number, name: string, short?: string): Promise<Brand> {
  return api<Brand>(`/api/brands/${id}`, { method: "PUT", json: short ? { name, short } : { name } });
}

export function deleteBrand(id: number): Promise<void> {
  return api<void>(`/api/brands/${id}`, { method: "DELETE" });
}

export function createBuggy(input: BuggyInput): Promise<Buggy> {
  return api<Buggy>("/api/buggies", { method: "POST", json: input });
}

export function updateBuggy(id: number, input: BuggyInput): Promise<Buggy> {
  return api<Buggy>(`/api/buggies/${id}`, { method: "PUT", json: input });
}

/** Quick status change from the dashboard's repair list (admin, technieker). */
export function setBuggyStatus(id: number, status: BuggyStatus): Promise<Buggy> {
  return api<Buggy>(`/api/buggies/${id}/status`, { method: "PATCH", json: { status } });
}

/** Werkplaats: what a new or returned buggy still needs (intake/te_inspecteren → beschikbaar, te_herstellen or af_te_schrijven). */
export function inspectBuggy(id: number, input: InspectionInput): Promise<Buggy> {
  return api<Buggy>(`/api/buggies/${id}/inspection`, { method: "POST", json: input });
}

/** Werkplaats: repair and/or cleaning done; once both are done the buggy is beschikbaar. */
export function finishMaintenance(id: number, done: { repaired?: true; cleaned?: true }): Promise<Buggy> {
  return api<Buggy>(`/api/buggies/${id}/maintenance`, { method: "PATCH", json: done });
}

/** Technieker or admin: propose scrapping; only an admin scraps. */
export function proposeScrap(id: number, scrapReason: string): Promise<Buggy> {
  return api<Buggy>(`/api/buggies/${id}/scrap-proposal`, { method: "POST", json: { scrapReason } });
}

/** Admin: keep the buggy after all (back to te_herstellen). */
export function rejectScrap(id: number): Promise<Buggy> {
  return api<Buggy>(`/api/buggies/${id}/scrap-proposal`, { method: "DELETE" });
}

/** Admin: scrap; the buggy is deleted SCRAPPED_RETENTION_DAYS later. */
export function scrapBuggy(id: number): Promise<Buggy> {
  return api<Buggy>(`/api/buggies/${id}/scrap`, { method: "POST" });
}

/** Admin: undo a scrap before the buggy is deleted. */
export function unscrapBuggy(id: number): Promise<Buggy> {
  return api<Buggy>(`/api/buggies/${id}/scrap`, { method: "DELETE" });
}

export function getBuggyTypes(): Promise<BuggyTypeEntry[]> {
  return api<BuggyTypeEntry[]>("/api/buggy-types");
}

/** prefix (afkorting, 2 letters) is optional: left out, the backend takes the first 2 letters of the name. */
export function createBuggyType(name: string, prefix?: string): Promise<BuggyTypeEntry> {
  return api<BuggyTypeEntry>("/api/buggy-types", { method: "POST", json: { name, ...(prefix && { prefix }) } });
}

/** Renames it on every buggy too. A left-out prefix is derived from the new name again. */
export function renameBuggyType(id: number, name: string, prefix?: string): Promise<BuggyTypeEntry> {
  return api<BuggyTypeEntry>(`/api/buggy-types/${id}`, { method: "PUT", json: { name, ...(prefix && { prefix }) } });
}

/** PUT /api/buggy-types/:id/checklist body. */
export type BuggyTypeChecklist = Pick<BuggyTypeEntry, "subtitle" | "parts">;

/** Admin: the passport subtitle + checklist rows of a type. */
export function updateBuggyTypeChecklist(id: number, checklist: BuggyTypeChecklist): Promise<BuggyTypeEntry> {
  return api<BuggyTypeEntry>(`/api/buggy-types/${id}/checklist`, {
    method: "PUT",
    json: { subtitle: checklist.subtitle, parts: checklist.parts },
  });
}

export function deleteBuggyType(id: number): Promise<void> {
  return api<void>(`/api/buggy-types/${id}`, { method: "DELETE" });
}

export function getBuggyCategories(): Promise<BuggyCategory[]> {
  return api<BuggyCategory[]>("/api/buggy-categories");
}

export function createBuggyCategory(name: string): Promise<BuggyCategory> {
  return api<BuggyCategory>("/api/buggy-categories", { method: "POST", json: { name } });
}

export function renameBuggyCategory(id: number, name: string): Promise<BuggyCategory> {
  return api<BuggyCategory>(`/api/buggy-categories/${id}`, { method: "PUT", json: { name } });
}

export function deleteBuggyCategory(id: number): Promise<void> {
  return api<void>(`/api/buggy-categories/${id}`, { method: "DELETE" });
}

export function deleteBuggy(id: number): Promise<void> {
  return api<void>(`/api/buggies/${id}`, { method: "DELETE" });
}

export function uploadBuggyImage(id: number, file: File): Promise<Buggy> {
  const form = new FormData();
  form.append("image", file);
  return api<Buggy>(`/api/buggies/${id}/images`, { method: "POST", body: form });
}

export function deleteBuggyImage(id: number, index: number): Promise<Buggy> {
  return api<Buggy>(`/api/buggies/${id}/images/${index}`, { method: "DELETE" });
}
