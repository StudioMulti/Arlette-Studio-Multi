import {useId, useState} from "react";
import type {Buggy, BuggyStatus, Role} from "@/api/types";
import type {BuggyFilters} from "@/api/buggies";
import {getBrands, getBuggyCategories, getBuggyTypes} from "@/api";
import {useApi} from "@/hooks/useApi";
import {
    AGE_OPTIONS,
    CHILDREN_OPTIONS,
    COLORS,
    NO_COLOR,
    countActiveFilters,
    partLabel,
    type FilterOption,
    type ListFilterKey,
} from "@/lib/filters";
import {colorLabels, colorSwatches, publicStatusLabels, statusLabels} from "@/lib/labels";
import SidebarFilter from "@/components/SidebarFilter";
import { compareNl } from "@/lib/list";
import s from "./style.module.css";

interface Props {
    filters: BuggyFilters;
    onChange: (update: Partial<BuggyFilters>) => void;
    onToggleValue: (key: ListFilterKey, value: string | number) => void;
    onReset: () => void;
    /** Every buggy this user may see, unfiltered: source of the options and counts. */
    buggies: Buggy[] | null;
    /** Admin overview: how many buggies are scrapped. `buggies` leaves those out. */
    scrappedCount?: number;
    role: Role;
    title?: string;
    /**
     * Admin overview: shows "Beschikbaarheid" and "Zone", listing te_herstellen /
     * in_reparatie apart instead of one "In herstel".
     */
    showRepairDetail?: boolean;
}

// Backend never returns the non-available statuses to a volunteer (LENDABLE_STATUS).
// Scrapped buggies only for admins (the backend lists them only when asked by status).
const STAFF_STATUSES: BuggyStatus[] = [
    "intake", "beschikbaar", "gereserveerd", "uitgeleend", "te_inspecteren", "te_herstellen", "in_reparatie", "af_te_schrijven",
];
const STATUSES: Record<Role, BuggyStatus[]> = {
    admin: [...STAFF_STATUSES, "afgeschreven"],
    technieker: STAFF_STATUSES,
    vrijwilliger: ["beschikbaar"],
};

/**
 * Catalogue filters ("filters" in Figma), filled from live data. Can be
 * minimised on mobile. Onderdeel, type, aantal kinderen, leeftijd first;
 * merk and kleur under "Meer filters" (folded shut), with zone for admins. All but
 * zone are applied in the browser (matchesListFilters): the backend has no query
 * params for them.
 */
export default function FilterPanel({
                                        filters,
                                        onChange,
                                        onToggleValue,
                                        onReset,
                                        buggies,
                                        scrappedCount,
                                        role,
                                        title = "Filters",
                                        showRepairDetail = false,
                                    }: Props) {
    const bodyId = useId();
    const [open, setOpen] = useState(false);
    const {data: brands} = useApi(getBrands, []);
    const {data: types} = useApi(getBuggyTypes, []);
    const {data: categories} = useApi(getBuggyCategories, []);
    // Read once: after that the user opens and closes "Meer filters" themself.
    const [moreOpen, setMoreOpen] = useState(
        () => !!(filters.brands?.length || filters.colors?.length || (showRepairDetail && filters.zone)),
    );
    const moreId = useId();

    const statuses = STATUSES[role];
    const labels = showRepairDetail ? statusLabels : publicStatusLabels;
    // One option per distinct label; "In herstel" stands for both repair statuses.
    const statusOptions = [...new Set(statuses.map((st) => labels[st]))].map((label) => ({
        label,
        values: statuses.filter((st) => labels[st] === label),
    }));
    const selectedStatuses = filters.status ?? [];
    const activeCount = countActiveFilters(filters, labels);
    const count = (test: (buggy: Buggy) => boolean) => buggies?.filter(test).length;
    // Keep the selected zone listed, also when no buggy is in it any more.
    const zones = [
        ...new Set([...(buggies ?? []).map((b) => b.zone), ...(filters.zone ? [filters.zone] : [])]),
    ].sort((a, b) => a.localeCompare(b, "nl", {numeric: true}));
    // Brands from GET /api/brands, plus any a buggy or the URL still names.
    const brandNames = [
        ...new Set([
            ...(brands ?? []).map((b) => b.name),
            ...(buggies ?? []).map((b) => b.brand),
            ...(filters.brands ?? []),
        ]),
    ].sort(compareNl);
    // "Onderdeel": types from GET /api/buggy-types, same idea.
    const parts = [
        ...new Set([
            ...(types ?? []).map((t) => t.name),
            ...(buggies ?? []).map((b) => b.type),
            ...(filters.parts ?? []),
        ]),
    ]
        .map((type) => ({id: type, label: partLabel(type), test: (b: Buggy) => b.type === type}))
        .sort((a, b) => compareNl(a.label, b.label));
    // "Type buggy", oldest first: keeps the designed order, new ones come last.
    const categoryOptions = [...(categories ?? [])]
        .sort((a, b) => a.id - b.id)
        .map(({key, name}) => ({id: key, label: name, test: (b: Buggy) => b.categories.includes(key)}));
    // Only colours some buggy has (or that are selected), in the fixed order.
    const colors = COLORS.filter(
        (c) => buggies?.some((b) => b.color === c) || filters.colors?.includes(c),
    );

    /** A section of checkboxes whose values are option ids. */
    const listSection = (
        title: string,
        key: Exclude<ListFilterKey, "status">,
        options: (FilterOption & { swatch?: string })[],
    ) => {
        const selected = filters[key] ?? [];
        return (
            <SidebarFilter
                title={title}
                filters={options.map((o) => ({name: o.label, amount: count(o.test), swatch: o.swatch}))}
                selected={options.filter((o) => (selected as string[]).includes(o.id)).map((o) => o.label)}
                onToggle={(label) => {
                    const option = options.find((o) => o.label === label);
                    if (option) onToggleValue(key, option.id);
                }}
            />
        );
    };

    const heading = (
        <>
            {title}
            {activeCount > 0 && <span className={s.count}>{activeCount}<span className="visuallyHidden"> actief</span></span>}
        </>
    );

    return (
        <form className={s.panel} aria-label="Filters" onSubmit={(e) => e.preventDefault()}>
            <div className={s.header}>
                <h2>
                    <span className={s.staticTitle}>{heading}</span>
                    <button
                        type="button"
                        className={s.toggle}
                        aria-expanded={open}
                        aria-controls={bodyId}
                        onClick={() => setOpen(!open)}
                    >
                        {heading}
                        <span className={`${s.chevron} ${open ? s.chevronOpen : ""}`} aria-hidden="true"/>
                    </button>
                </h2>
                <button type="button" className={s.reset} onClick={onReset} aria-label="Filters wissen">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round"
                         strokeLinecap="round" aria-hidden="true">
                        <path d="M3 4h18l-7 9v7l-4-2v-5z" fill="currentColor"/>
                        <path d="m17 15 5 5m0-5-5 5"/>
                    </svg>
                </button>
            </div>

            <div id={bodyId} className={`${s.body} ${open ? s.bodyOpen : ""}`}>
                {showRepairDetail && (
                    <SidebarFilter
                        title="Beschikbaarheid"
                        filters={statusOptions.map(({label, values}) => ({
                            name: label,
                            amount: values.includes("afgeschreven")
                                ? scrappedCount
                                : count((b) => values.includes(b.status)),
                        }))}
                        selected={statusOptions
                            .filter(({values}) => values.some((v) => selectedStatuses.includes(v)))
                            .map(({label}) => label)}
                        onToggle={(label) => {
                            const option = statusOptions.find((o) => o.label === label);
                            if (!option) return;
                            // Toggle the group as a whole, in one update.
                            const on = option.values.some((v) => selectedStatuses.includes(v));
                            const rest = selectedStatuses.filter((v) => !option.values.includes(v));
                            const next = on ? rest : [...rest, ...option.values];
                            onChange({status: next.length ? next : undefined});
                        }}
                    />
                )}

                {listSection("Onderdeel", "parts", parts)}
                {listSection("Type buggy", "types", categoryOptions)}
                {listSection("Aantal kinderen", "children", CHILDREN_OPTIONS)}
                {listSection("Leeftijd en gewicht", "ages", AGE_OPTIONS)}

                {/* Folded shut, unless a merk, kleur or zone is already selected (e.g. from the URL). */}
                {(brandNames.length > 0 || colors.length > 0 || showRepairDetail) && (
                    <div className={`${s.more} ${moreOpen ? s.moreOpen : ""}`}>
                        <button
                            type="button"
                            className={s.moreToggle}
                            aria-expanded={moreOpen}
                            aria-controls={moreId}
                            onClick={() => setMoreOpen(!moreOpen)}
                        >
                            <span className={s.moreChevron} aria-hidden="true"/>
                            <span>Meer filters</span>
                        </button>
                        {/* Stays in the DOM so it can animate like the sections above; inert while closed */}
                        <div id={moreId} className={s.moreBody} inert={!moreOpen}>
                        <div className={s.moreInner}>
                            {brandNames.length > 0 &&
                                listSection(
                                    "Merk",
                                    "brands",
                                    brandNames.map((name) => ({id: name, label: name, test: (b) => b.brand === name})),
                                )}

                            {(colors.length > 0 || showRepairDetail) &&
                                listSection("Kleur", "colors", [
                                    ...colors.map((c) => ({
                                        id: c,
                                        label: colorLabels[c],
                                        swatch: colorSwatches[c],
                                        test: (b: Buggy) => b.color === c,
                                    })),
                                    // Admin only: find the buggies whose colour still has to be filled in.
                                    ...(showRepairDetail
                                        ? [{id: NO_COLOR, label: "Geen kleur", test: (b: Buggy) => !b.color}]
                                        : []),
                                ])}

                            {showRepairDetail && zones.length > 0 && (
                                <SidebarFilter
                                    title="Zone"
                                    filters={zones.map((zone) => ({name: zone, amount: count((b) => b.zone === zone)}))}
                                    selected={filters.zone ? [filters.zone] : []}
                                    onToggle={(zone) => onChange({zone: filters.zone === zone ? undefined : zone})}
                                />
                            )}
                        </div>
                        </div>
                    </div>
                )}
            </div>
        </form>
    );
}
