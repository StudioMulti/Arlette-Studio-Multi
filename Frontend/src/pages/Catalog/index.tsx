import { getBuggies } from "@/api";
import type { BuggyFilters } from "@/api/buggies";
import BuggyCard from "@/components/BuggyCard";
import FilterPanel from "@/components/FilterPanel";
import Container from "@/components/Container";
import ErrorText from "@/components/ErrorText";
import { useApi } from "@/hooks/useApi";
import { useBuggyFilters } from "@/hooks/useBuggyFilters";
import { matchesListFilters } from "@/lib/filters";
import { BYB_AGES, BYB_PATH, BYB_TYPES } from "@/lib/byb";
import { Link } from "react-router-dom";
import type { Buggy } from "@/api/types";
import s from "./style.module.css";

/** "Bekijk ook" holds at most this many buggies. */
const SEE_ALSO_MAX = 8;

function BuggyGrid({ buggies }: { buggies: Buggy[] }) {
    return (
        <div className="cardGrid">
            {buggies.map((buggy) => <BuggyCard key={buggy.id} buggy={buggy} />)}
        </div>
    );
}

/** Yellow band over the plain catalogue: the way into the wizard. */
function BybInvite() {
    return (
        <div className={s.bybBanner}>
            <Container className={`${s.bybInner} ${s.bybInvite}`}>
                <img className={s.bybLogo} src="/assets/byb/buggytheek-logo.svg" alt="Buggy Theek" />
                <div className={s.bybText}>
                    <h2>Hulp nodig bij het kiezen?</h2>
                    <Link className="btn" to={BYB_PATH}>Bouw jouw buggy</Link>
                </div>
            </Container>
        </div>
    );
}

/** Yellow band over the catalogue after the wizard: the chosen types and age. */
function BybBanner({ filters }: { filters: BuggyFilters }) {
    const chosen = [
        ...BYB_TYPES.filter((t) => filters.types?.includes(t.id)),
        ...BYB_AGES.filter((a) => filters.ages?.includes(a.id)),
    ];
    return (
        <div className={s.bybBanner}>
            <Container className={s.bybInner}>
                <img className={s.bybLogo} src="/assets/byb/buggytheek-logo.svg" alt="Buggy Theek" />
                <ul className={s.bybChoices} aria-label="Uw keuzes">
                    {chosen.map((c) => (
                        <li key={c.id}>
                            <img src={c.icon} alt="" />
                            <span>{c.detail ?? c.label}</span>
                        </li>
                    ))}
                </ul>
                <div className={s.bybText}>
                    <h2>Uw keuzes</h2>
                    <Link className="btn" to={BYB_PATH}>Doe de test opnieuw</Link>
                </div>
            </Container>
        </div>
    );
}

export default function Catalog() {
    const { filters, setFilters, toggleValue, resetFilters } = useBuggyFilters("catalogus");

    // Same page for every role: the backend only lists available buggies here.
    const effectiveFilters: BuggyFilters = filters;
    const filtersKey = JSON.stringify(effectiveFilters);

    const { data: fetched, error, loading } = useApi(
        () => getBuggies(effectiveFilters),
        [filtersKey],
    );
    const buggies = fetched?.filter((b) => matchesListFilters(b, filters)) ?? null;
    // After the wizard: the other buggies of the same search, whatever type and age.
    const seeAlso = filters.byb && fetched && buggies
        ? fetched
            .filter((b) => !buggies.includes(b)
                && matchesListFilters(b, { ...filters, types: undefined, ages: undefined }))
            .slice(0, SEE_ALSO_MAX)
        : [];
    // Unfiltered: feeds the filter options and counts.
    const { data: allBuggies } = useApi(() => getBuggies(), []);

    // The page's <main> comes from AppShell (App.tsx)
    return (
            <>
                {filters.byb ? <BybBanner filters={filters} /> : <BybInvite />}
                <Container>
                    <h1 className="visuallyHidden">Catalogus</h1>
                    <div className={s.layout}>
                        <FilterPanel
                            filters={filters}
                            onChange={setFilters}
                            onToggleValue={toggleValue}
                            onReset={resetFilters}
                            buggies={allBuggies}
                            role="vrijwilliger"
                        />

                        <section className={s.results} aria-label="Buggy’s">
                            <ErrorText className={s.message}>{error}</ErrorText>
                            {loading && <p className={s.message} role="status">Buggy’s laden…</p>}
                            {filters.byb && buggies !== null && (
                                <h2 className={s.sectionTitle}>Onze suggesties</h2>
                            )}
                            {buggies !== null && buggies.length === 0 && (
                                <p className={s.message}>
                                    {filters.byb
                                        ? "Geen buggy’s die precies passen bij uw keuzes."
                                        : allBuggies?.length
                                            ? "Geen buggy’s gevonden. Pas de filters of zoekterm aan."
                                            : "Nog geen buggy’s."}
                                </p>
                            )}
                            {buggies !== null && buggies.length > 0 && <BuggyGrid buggies={buggies} />}
                            {seeAlso.length > 0 && (
                                <>
                                    <h2 className={`${s.sectionTitle} ${s.seeAlso}`}>Bekijk ook</h2>
                                    <BuggyGrid buggies={seeAlso} />
                                </>
                            )}
                        </section>
                    </div>
                </Container>
            </>
    );
}
