import { useCallback, useEffect, useMemo, useRef } from "react";
import { useSearchParams } from "react-router-dom";
import type { BuggyFilters } from "@/api/buggies";
import { loadFilterQuery, saveFilterQuery } from "@/lib/filterSession";
import { encodeFilters, parseFilters, type ListFilterKey } from "@/lib/filters";

export interface UseBuggyFiltersResult {
  filters: BuggyFilters;
  /** Merge a partial update into the URL state. */
  setFilters: (update: Partial<BuggyFilters>) => void;
  /** Toggle one value inside an array-valued filter (status, brands, ...). */
  toggleValue: (key: ListFilterKey, value: string | number) => void;
  /** Clear all filters. */
  resetFilters: () => void;
}

/**
 * Catalogue filter state, sourced from the URL search params (shareable/bookmarkable).
 * With `persistKey`, the query is also kept in sessionStorage: opening the page
 * without params (bare link back) restores the last filters of this session.
 */
export function useBuggyFilters(persistKey?: string): UseBuggyFiltersResult {
  const [searchParams, setSearchParams] = useSearchParams();
  const restored = useRef(false);

  useEffect(() => {
    if (!persistKey) return;
    const query = searchParams.toString();
    if (!restored.current) {
      restored.current = true;
      const stored = !query && loadFilterQuery(persistKey);
      if (stored) {
        setSearchParams(new URLSearchParams(stored), { replace: true });
        return;
      }
    }
    saveFilterQuery(persistKey, query);
  }, [persistKey, searchParams, setSearchParams]);

  const filters = useMemo(() => parseFilters(searchParams), [searchParams]);

  const setFilters = useCallback(
    (update: Partial<BuggyFilters>) => {
      setSearchParams(
        (prev) => encodeFilters({ ...parseFilters(prev), ...update }),
        { replace: true },
      );
    },
    [setSearchParams],
  );

  const toggleValue = useCallback(
    (key: ListFilterKey, value: string | number) => {
      setSearchParams(
        (prev) => {
          const next = parseFilters(prev);
          const v = String(value);
          const current = (next[key] ?? []) as (string | number)[];
          const updated = current.includes(v) ? current.filter((c) => c !== v) : [...current, v];
          return encodeFilters({ ...next, [key]: updated.length ? updated : undefined });
        },
        { replace: true },
      );
    },
    [setSearchParams],
  );

  const resetFilters = useCallback(() => {
    setSearchParams({}, { replace: true });
  }, [setSearchParams]);

  return { filters, setFilters, toggleValue, resetFilters };
}
