import { useState } from "react";
import { deleteBuggy, getBuggies, getBuggyCategories } from "@/api";
import type { Buggy, BuggyStatus } from "@/api/types";
import AdminList from "@/components/AdminList";
import BuggyCardAdmin from "@/components/BuggyCardAdmin";
import BuggyCardAdminGrid from "@/components/BuggyCardAdminGrid";
import FilterPanel from "@/components/FilterPanel";
import PageHeading from "@/components/PageHeading";
import Container from "@/components/Container";
import { useApi } from "@/hooks/useApi";
import { useAuth } from "@/context/AuthContext";
import { useBuggyFilters } from "@/hooks/useBuggyFilters";
import { useConfirm } from "@/hooks/useConfirm";
import { useRun } from "@/hooks/useRun";
import { buggySheet } from "@/lib/buggyExport";
import { matchesListFilters } from "@/lib/filters";
import { errorMessage } from "@/lib/errors";
import { saveExcel } from "@/lib/excel";
import { todayIso } from "@/lib/format";
import { statusLabels } from "@/lib/labels";
import s from "./style.module.css";

/** "Overzicht buggy's": BuggyCardAdm grid + admin panel. */
export default function AdminBuggies() {
  const role = useAuth().user?.role ?? "technieker";
  const isAdmin = role === "admin";
  const { filters, setFilters, toggleValue, resetFilters } = useBuggyFilters();
  const filtersKey = JSON.stringify(filters);

  const {
    data: fetched,
    error,
    loading,
    retry,
  } = useApi(() => getBuggies({ ...filters, all: true }), [filtersKey]);
  const buggies =
    fetched?.filter((b) => matchesListFilters(b, filters)) ?? null;
  const { data: allBuggies, retry: retryAll } = useApi(
    () => getBuggies({ all: true }),
    [],
  );
  // `all` alone leaves out the scrapped buggies: fetched apart, only for their count in the filter.
  const { data: scrapped, retry: retryScrapped } = useApi(
    () => (isAdmin ? getBuggies({ all: true, status: ["afgeschreven"] }) : Promise.resolve([])),
    [isAdmin],
  );

  // Own state: the URL value is trimmed, which would eat spaces while typing.
  const [search, setSearch] = useState(filters.q ?? "");
  const [view, setView] = useState<"list" | "grid">(() =>
    localStorage.getItem("adminBuggiesView") === "grid" ? "grid" : "list",
  );
  const changeView = (next: "list" | "grid"): void => {
    setView(next);
    localStorage.setItem("adminBuggiesView", next);
  };
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const { confirm, dialog } = useConfirm();
  const remove = async (buggy: Buggy): Promise<void> => {
    if (!(await confirm({ text: `Buggy "${buggy.name}" verwijderen?`, confirmLabel: "Verwijderen" }))) return;
    setDeleteError(null);
    try {
      await deleteBuggy(buggy.id);
      retry();
      retryAll();
      retryScrapped();
    } catch (err) {
      setDeleteError(errorMessage(err));
    }
  };

  const [exporting, setExporting] = useState(false);
  const download = useRun();
  // Every buggy, whatever the filters show. `all` alone leaves out the scrapped ones, so ask for each status.
  const exportAll = async (): Promise<void> => {
    setExporting(true);
    await download.run(async () => {
      const [every, categories] = await Promise.all([
        getBuggies({ all: true, status: Object.keys(statusLabels) as BuggyStatus[] }),
        getBuggyCategories(),
      ]);
      await saveExcel([buggySheet(every, window.location.origin, categories)], `buggys-${todayIso()}.xlsx`);
    });
    setExporting(false);
  };

  return (
    <div>
      {dialog}
      <Container>
        <PageHeading title="Overzicht buggy’s" back />

        <div className={s.layout}>
          <aside className={s.panel}>
            <FilterPanel
              filters={filters}
              onChange={setFilters}
              onToggleValue={toggleValue}
              onReset={() => {
                setSearch("");
                resetFilters();
              }}
              buggies={allBuggies}
              scrappedCount={scrapped?.length}
              role={role}
              title="Adminpaneel"
              showRepairDetail
            />
          </aside>

          <AdminList
            className={s.results}
            addTo="/admin/buggies/nieuw"
            addLabel="Nieuwe buggy toevoegen"
            grid={view === "grid"}
            toolbar={
              <div className={s.toolbar}>
                <input
                  className={s.search}
                  type="search"
                  aria-label="Buggy’s opzoeken op ID, naam of merk"
                  placeholder="ID, naam of merk"
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setFilters({ q: e.target.value.trim() || undefined });
                  }}
                />
                <div
                  className={s.viewToggle}
                  role="group"
                  aria-label="Weergave"
                >
                  <button
                    type="button"
                    className={view === "list" ? s.active : ""}
                    aria-pressed={view === "list"}
                    aria-label="Lijstweergave"
                    onClick={() => changeView("list")}
                  >
                    <svg
                      viewBox="0 0 24 24"
                      fill="currentColor"
                      aria-hidden="true"
                    >
                      <rect x="3" y="4" width="18" height="4" rx="1" />
                      <rect x="3" y="10" width="18" height="4" rx="1" />
                      <rect x="3" y="16" width="18" height="4" rx="1" />
                    </svg>
                  </button>
                  <button
                    type="button"
                    className={view === "grid" ? s.active : ""}
                    aria-pressed={view === "grid"}
                    aria-label="Rasterweergave"
                    onClick={() => changeView("grid")}
                  >
                    <svg
                      viewBox="0 0 24 24"
                      fill="currentColor"
                      aria-hidden="true"
                    >
                      <rect x="3" y="3" width="8" height="8" rx="1" />
                      <rect x="13" y="3" width="8" height="8" rx="1" />
                      <rect x="3" y="13" width="8" height="8" rx="1" />
                      <rect x="13" y="13" width="8" height="8" rx="1" />
                    </svg>
                  </button>
                </div>
                {isAdmin && (
                  <button
                    className={`btn btnOutline ${s.export}`}
                    type="button"
                    disabled={exporting}
                    title="Alle buggy’s, ook wat de filters verbergen"
                    onClick={() => void exportAll()}
                  >
                    {exporting ? "Exporteren…" : "Exporteren naar Excel"}
                  </button>
                )}
              </div>
            }
            loading={loading}
            error={error ?? deleteError ?? download.error}
            emptyText={
              buggies?.length === 0
                ? allBuggies?.length
                  ? "Geen buggy’s gevonden."
                  : "Nog geen buggy’s."
                : null
            }
          >
            {buggies?.map((buggy) => {
              const onDelete = isAdmin ? () => void remove(buggy) : undefined;
              return view === "grid" ? (
                <BuggyCardAdminGrid
                  key={buggy.id}
                  buggy={buggy}
                  onDelete={onDelete}
                />
              ) : (
                <BuggyCardAdmin
                  key={buggy.id}
                  buggy={buggy}
                  onDelete={onDelete}
                />
              );
            })}
          </AdminList>
        </div>
      </Container>
    </div>
  );
}
