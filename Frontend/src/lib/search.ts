// Header search: autocomplete suggestions from data already loaded.
import type { Buggy } from "@/api/types";
import { colorLabels } from "@/lib/labels";
import { partLabel } from "@/lib/filters";

export type SuggestionKind = "buggy" | "brand" | "zone" | "color" | "type" | "search";

export interface Suggestion {
  kind: SuggestionKind;
  label: string;
  /** Why it matched, e.g. "ID 12" or "Merk". */
  hint: string;
  to: string;
}

const norm = (s: string) =>
  s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();

const catalog = (params: Record<string, string>) =>
  `/catalogus?${new URLSearchParams(params).toString()}`;

/** Every word of the query appears in the buggy's name, brand, model, code or intake id (accents and case ignored). */
export function matchesBuggyText(buggy: Buggy, query: string): boolean {
  const words = norm(query).split(/\s+/).filter(Boolean);
  const text = norm([buggy.name, buggy.brand, buggy.model, buggy.code, buggy.intakeId].join(" "));
  return words.every((word) => text.includes(word));
}

/** Buggy whose id, code or intake id equals the query exactly. */
export function exactBuggy(buggies: Buggy[], query: string): Buggy | undefined {
  const q = norm(query).replace(/^#/, "");
  if (!q) return undefined;
  return buggies.find(
    (b) => String(b.id) === q || norm(b.code) === q || (b.intakeId && norm(b.intakeId) === q),
  );
}

function buggyHint(b: Buggy, q: string): string {
  const id = q.replace(/^#/, "");
  if (String(b.id) === id) return `ID ${b.id}`;
  if (norm(b.code).includes(q)) return `Code ${b.code}`;
  if (b.intakeId && norm(b.intakeId).includes(q)) return `Intake ${b.intakeId}`;
  return [b.brand, b.code].filter(Boolean).join(" · ");
}

function matchesBuggy(b: Buggy, q: string): boolean {
  if (String(b.id) === q.replace(/^#/, "")) return true;
  return [b.name, b.brand, b.model, b.code, b.intakeId].some((f) => f && norm(f).includes(q));
}

/** Ranked suggestions: exact id first, then buggies, then filters. */
export function buildSuggestions(
  query: string,
  buggies: Buggy[],
  limit = 8,
): Suggestion[] {
  const q = norm(query);
  if (!q) return [];
  const out: Suggestion[] = [];

  const exact = exactBuggy(buggies, query);
  const starts = (s: string) => norm(s).startsWith(q);
  const ranked = buggies
    .filter((b) => b !== exact && matchesBuggy(b, q))
    .sort((a, b) => Number(starts(b.name)) - Number(starts(a.name)) || a.name.localeCompare(b.name));
  for (const b of [exact, ...ranked].filter((b): b is Buggy => !!b).slice(0, 5)) {
    out.push({ kind: "buggy", label: b.name, hint: buggyHint(b, q), to: `/buggy/${b.id}` });
  }

  const brands = [...new Set(buggies.map((b) => b.brand))].filter((b) => norm(b).includes(q));
  for (const brand of brands.slice(0, 2)) {
    out.push({ kind: "brand", label: brand, hint: "Merk", to: catalog({ merk: brand }) });
  }

  for (const [id, label] of Object.entries(colorLabels)) {
    if (norm(label).startsWith(q)) out.push({ kind: "color", label, hint: "Kleur", to: catalog({ kleur: id }) });
  }
  for (const type of new Set(buggies.map((b) => b.type))) {
    const label = partLabel(type);
    if (norm(type).startsWith(q) || norm(label).startsWith(q)) {
      out.push({ kind: "type", label, hint: "Onderdeel", to: catalog({ onderdeel: type }) });
    }
  }

  const zone = buggies.find((b) => b.zone && norm(b.zone) === q.replace(/^zone\s*/, ""))?.zone;
  if (zone) out.push({ kind: "zone", label: `Zone ${zone}`, hint: "Locatie", to: catalog({ zone }) });

  const result = out.slice(0, limit);
  result.push({
    kind: "search",
    label: `Zoek "${query.trim()}"`,
    hint: "Catalogus",
    to: catalog({ q: query.trim() }),
  });
  return result;
}
