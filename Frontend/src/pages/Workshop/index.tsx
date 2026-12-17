import {useState, type FormEvent, type KeyboardEvent, type ReactNode} from "react";
import {Link, useLocation, useNavigate, useSearchParams} from "react-router-dom";
import {
    finishMaintenance,
    getBuggies,
    getStaffRentals,
    inspectBuggy,
    proposeScrap,
    rejectScrap,
    scrapBuggy,
    setRentalStatus,
    unscrapBuggy,
} from "@/api";
import type {Buggy, BuggyStatus, RentalStatus, StaffRental} from "@/api/types";
import Container from "@/components/Container";
import Modal from "@/components/Modal";
import PageHeading from "@/components/PageHeading";
import ErrorText from "@/components/ErrorText";
import {useAuth} from "@/context/AuthContext";
import {useApi} from "@/hooks/useApi";
import { useConfirm } from "@/hooks/useConfirm";
import {errorMessage} from "@/lib/errors";
import {deletedOn, rentalStatusLabels, SCRAPPED_RETENTION_DAYS, statusLabels} from "@/lib/labels";
import { formatPhone, todayIso } from "@/lib/format";
import {matchesRental} from "./search";
import {matchesBuggyText} from "@/lib/search";
import s from "./style.module.css";

type TabId = "intake" | "reservaties" | "ophalen" | "uitgeleend" | "inspectie" | "onderhoud" | "buitengebruik" | "afgeschreven"
    | "beschikbaar" | "omloop" | "historiek";

interface Tab {
    id: TabId;
    label: string;
    rentals?: RentalStatus[];   // rental tabs: rentals in these statuses
    buggies?: BuggyStatus[];    // buggy tabs: buggies in these statuses
    adminOnly?: boolean;
}

const IN_CIRCULATION: BuggyStatus[] = [
    "intake", "beschikbaar", "gereserveerd", "uitgeleend", "te_inspecteren", "te_herstellen", "in_reparatie",
];

// The order a buggy goes through: (intake when new), prep, pickup, with the family, inspection, maintenance, (scrap)
const TABS: Tab[] = [
    {id: "intake", label: "Intake", buggies: ["intake"]},
    {id: "reservaties", label: "Reservaties", rentals: ["gereserveerd"]},
    {id: "ophalen", label: "Klaar om op te halen", rentals: ["klaar"]},
    {id: "uitgeleend", label: "Uitgeleend", rentals: ["opgehaald"]},
    {id: "inspectie", label: "Inspectie", buggies: ["te_inspecteren"]},
    {id: "onderhoud", label: "Onderhoud", buggies: ["te_herstellen", "in_reparatie"]},
    {id: "buitengebruik", label: "Buiten gebruik", buggies: ["af_te_schrijven"]},
    {id: "afgeschreven", label: "Afgeschreven", buggies: ["afgeschreven"], adminOnly: true},
    // Overviews, no work: what can go out now, and every buggy still in use (not buiten gebruik or afgeschreven)
    {id: "beschikbaar", label: "Beschikbaar", buggies: ["beschikbaar"]},
    {id: "omloop", label: "In omloop", buggies: IN_CIRCULATION},
    // Rentals no other tab lists by family: the way to their order when a family asks to see or erase its data
    {id: "historiek", label: "Historiek", rentals: ["terug", "afgerond", "geannuleerd"], adminOnly: true},
];

// Opened when the url names no tab: the daily work, not the intake in front of it
const DEFAULT_TAB: TabId = "reservaties";

const formatDate = (iso: string | null): string =>
    iso ? new Date(`${iso.slice(0, 10)}T00:00:00`).toLocaleDateString("nl-BE") : "–";

/**
 * Werkplaats (admin, technieker): every step between an order and the buggy being lendable again.
 * Rentals: prep → pickup → back. Buggies: intake (new) or inspection → repair/cleaning → beschikbaar, or a scrap proposal
 * that only an admin can confirm.
 */

/** Where "Houden" sends a buggy back to, after the werkplaats tab it lands in. */
const KEEP_TARGET: Partial<Record<BuggyStatus, string>> = {
    intake: "intake",
    te_inspecteren: "inspectie",
    te_herstellen: "onderhoud",
    in_reparatie: "onderhoud",
};
export default function Workshop() {
    const isAdmin = useAuth().user?.role === "admin";
    const tabs = TABS.filter((t) => isAdmin || !t.adminOnly);
    const [params, setParams] = useSearchParams();
    const tab = tabs.find((t) => t.id === (params.get("tab") ?? DEFAULT_TAB)) ?? tabs.find((t) => t.id === DEFAULT_TAB)!;

    // A technieker only needs the running ones; an admin also gets Historiek
    const rentals = useApi(
        () => getStaffRentals(isAdmin ? (Object.keys(rentalStatusLabels) as RentalStatus[]) : []),
        [isAdmin],
    );
    const buggies = useApi(
        // only what the visible tabs show: a technieker gets no onderhoud or afgeschreven buggies
        () => getBuggies({all: true, status: tabs.flatMap((t) => t.buggies ?? [])}),
        [isAdmin],
    );
    const [actionError, setActionError] = useState<string | null>(null);
    // Every tab: kept when switching tabs, so a family can be followed from reservatie to pickup
    const [search, setSearch] = useState("");
    const [busy, setBusy] = useState(false);
    const { confirm, dialog } = useConfirm();
    // Open "buiten gebruik stellen" popup: the buggy and how to send the proposal with its reason
    const [scrapProposal, setScrapProposal] = useState<ScrapProposal | null>(null);

    // Runs a change, then reloads both lists: a rental step can move a buggy and the other way round.
    // Returns the error message, or null when it worked.
    const act: Act = async (change) => {
        setActionError(null);
        setBusy(true);
        try {
            await change();
            rentals.retry();
            buggies.retry();
            return null;
        } catch (err) {
            const message = errorMessage(err);
            setActionError(message);
            return message;
        } finally {
            setBusy(false);
        }
    };

    const rentalsIn = (statuses: RentalStatus[]) => (rentals.data ?? []).filter((r) => statuses.includes(r.status));
    const listed = rentalsIn(tab.rentals ?? []).filter((r) => matchesRental(r, search));
    const buggiesIn = (statuses: BuggyStatus[]) => (buggies.data ?? []).filter((b) => statuses.includes(b.status));
    const found = (statuses: BuggyStatus[]) => buggiesIn(statuses).filter((b) => matchesBuggyText(b, search));
    // Shown instead of the tab's own empty text when only the search hides its rows
    const noHits = search.trim() && (tab.rentals ? rentalsIn(tab.rentals) : buggiesIn(tab.buggies ?? [])).length
        ? "Geen resultaten voor deze zoekopdracht." : undefined;
    const count = (t: Tab) => (t.rentals ? rentalsIn(t.rentals).length : buggiesIn(t.buggies ?? []).length);

    const loading = rentals.loading || buggies.loading;

    // Tab pattern: one tab stop, arrows/Home/End move between the tabs and open them
    const openTab = (id: TabId) => setParams({tab: id}, {replace: true});
    const tabKeys = (e: KeyboardEvent<HTMLButtonElement>) => {
        const i = tabs.findIndex((t) => t.id === tab.id);
        const moves: Record<string, number> = {ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: tabs.length - 1};
        const to = moves[e.key];
        if (to === undefined) return;
        e.preventDefault();
        const next = tabs[(to + tabs.length) % tabs.length];
        openTab(next.id);
        document.getElementById(`werkplaats-tab-${next.id}`)?.focus();
    };
    const error = rentals.error ?? buggies.error ?? actionError;

    return (
        <div className={s.page}>
            {dialog}
            <Container>
                <PageHeading title="Werkplaats" back>
                    <p>Nieuwe buggy&rsquo;s binnennemen, reservaties klaarzetten, buggy&rsquo;s meegeven, terugnemen en inspecteren.</p>
                </PageHeading>

                <div className={s.tabs} role="tablist" aria-label="Stap">
                    {tabs.map((t) => (
                        <button
                            key={t.id}
                            type="button"
                            role="tab"
                            aria-selected={t.id === tab.id}
                            id={`werkplaats-tab-${t.id}`}
                            aria-controls="werkplaats-panel"
                            tabIndex={t.id === tab.id ? 0 : -1}
                            className={t.id === tab.id ? "btnSmall" : `btnSmall ${s.off}`}
                            onClick={() => openTab(t.id)}
                            onKeyDown={tabKeys}
                        >
                            {t.label} <span className={s.count}>{count(t)}</span>
                        </button>
                    ))}
                </div>

                <div className={s.search}>
                    <input
                        type="search"
                        aria-label={tab.rentals ? "Reservaties opzoeken" : "Buggy’s opzoeken"}
                        placeholder={tab.rentals ? "Zoek op babytheek, gemeente, naam, buggy of code" : "Zoek op naam, merk, model of code"}
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                    />
                    {search && (
                        <button type="button" className={s.clear} aria-label="Zoekveld leegmaken" onClick={() => setSearch("")}>
                            <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
                                <path d="M2 2l10 10M12 2L2 12" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"/>
                            </svg>
                        </button>
                    )}
                </div>

                <section className={s.panel} id="werkplaats-panel" role="tabpanel" aria-labelledby={`werkplaats-tab-${tab.id}`}>
                    {loading && <p className={s.message} role="status">Laden…</p>}
                    <ErrorText className={s.message}>{error}</ErrorText>

                    {tab.rentals && rentals.data && (
                        <RentalTable
                            // Soonest start first is for work to do; in Historiek the latest matters most
                            rentals={tab.id === "historiek" ? [...listed].reverse() : listed}
                            empty={noHits ?? (tab.id === "historiek" ? "Nog geen teruggebrachte of geannuleerde buggy’s." : undefined)}
                            showStatus={tab.id === "historiek"}
                            isAdmin={isAdmin} busy={busy} act={act}/>
                    )}
                    {tab.id === "intake" && buggies.data && (
                        <BuggyTable buggies={found(["intake"])} detail="Te doen" extra="Paspoort"
                                    empty={noHits ?? "Geen nieuwe buggy’s in intake. Elke buggy die je toevoegt (een donatie of een aankoop, via Catalogusbeheer → Nieuwe buggy toevoegen) komt eerst hier, voor de eerste inspectie."}>
                            {(b) => <Inspection key={b.id} buggy={b} busy={busy} act={act} askScrap={setScrapProposal}/>}
                        </BuggyTable>
                    )}
                    {tab.id === "inspectie" && buggies.data && (
                        <BuggyTable buggies={found(["te_inspecteren"])} detail="Te doen" extra="Paspoort"
                                    empty={noHits ?? "Geen buggy’s in inspectie."}>
                            {(b) => <Inspection key={b.id} buggy={b} busy={busy} act={act} askScrap={setScrapProposal}/>}
                        </BuggyTable>
                    )}
                    {tab.id === "onderhoud" && buggies.data && (
                        <BuggyTable buggies={found(["te_herstellen", "in_reparatie"])} detail="Te doen" extra="Paspoort"
                                    empty={noHits ?? "Geen buggy’s in onderhoud."}>
                            {(b) => (
                                <BuggyTableRow key={b.id} buggy={b} extra={<PassportButton buggy={b}/>} detail={
                                    <ul className={s.todo}>
                                        {(b.needsRepair || b.repairDone) && (
                                            <li>Herstellen{b.repairDone && <Done/>}</li>
                                        )}
                                        {(b.needsCleaning || b.cleaningDone) && (
                                            <li>Kuisen{b.cleaningDone && <Done/>}</li>
                                        )}
                                    </ul>
                                }>
                                    {b.needsRepair && b.needsCleaning && (
                                        <button className="btnSmall" disabled={busy}
                                                onClick={() => void act(() => finishMaintenance(b.id, {repaired: true, cleaned: true}))}>
                                            Alles gedaan
                                        </button>
                                    )}
                                    {b.needsRepair && (
                                        <button className="btnSmall" disabled={busy}
                                                onClick={() => void act(() => finishMaintenance(b.id, {repaired: true}))}>
                                            Hersteld
                                        </button>
                                    )}
                                    {b.needsCleaning && (
                                        <button className="btnSmall" disabled={busy}
                                                onClick={() => void act(() => finishMaintenance(b.id, {cleaned: true}))}>
                                            Gekuist
                                        </button>
                                    )}
                                    <button className={`btnSmall ${s.off}`} disabled={busy}
                                            onClick={() => setScrapProposal({
                                                buggy: b,
                                                propose: (reason) => proposeScrap(b.id, reason),
                                            })}>
                                        Buiten gebruik stellen
                                    </button>
                                </BuggyTableRow>
                            )}
                        </BuggyTable>
                    )}
                    {tab.id === "buitengebruik" && buggies.data && (
                        <BuggyTable buggies={found(["af_te_schrijven"])} detail="Reden"
                                    empty={noHits ?? "Geen buggy’s buiten gebruik."}>
                            {(b) => (
                                <BuggyTableRow key={b.id} buggy={b} detail={
                                    <span className={s.reason}>{b.scrapReason ?? "–"}</span>
                                }>
                                    {isAdmin ? (
                                        <>
                                            <button
                                                className="btnSmall"
                                                disabled={busy}
                                                onClick={async () => {
                                                    const text = `"${b.name}" afschrijven? De buggy wordt na ${SCRAPPED_RETENTION_DAYS} dagen verwijderd.`;
                                                    if (await confirm({text, confirmLabel: "Afschrijven"})) void act(() => scrapBuggy(b.id));
                                                }}
                                            >
                                                Afschrijven
                                            </button>
                                            <button className={`btnSmall ${s.off}`} disabled={busy}
                                                    onClick={() => void act(() => rejectScrap(b.id))}>
                                                Houden, terug naar {KEEP_TARGET[b.statusBeforeScrap ?? "te_herstellen"] ?? "onderhoud"}
                                            </button>
                                        </>
                                    ) : (
                                        <span className={s.muted}>Wacht op een admin.</span>
                                    )}
                                </BuggyTableRow>
                            )}
                        </BuggyTable>
                    )}
                    {(tab.id === "beschikbaar" || tab.id === "omloop") && buggies.data && (
                        <BuggyTable buggies={found(tab.buggies ?? [])} detail="Status"
                                    empty={noHits ?? tab.id === "beschikbaar" ? "Geen beschikbare buggy’s." : "Geen buggy’s in omloop."}>
                            {(b) => <BuggyTableRow key={b.id} buggy={b} detail={statusLabels[b.status]}>{null}</BuggyTableRow>}
                        </BuggyTable>
                    )}
                    {tab.id === "afgeschreven" && buggies.data && (
                        <BuggyTable buggies={found(["afgeschreven"])} detail="Verwijderd op"
                                    empty={noHits ?? "Geen afgeschreven buggy’s."}>
                            {(b) => (
                                <BuggyTableRow key={b.id} buggy={b} detail={b.scrappedAt ? deletedOn(b.scrappedAt) : "–"}>
                                    <button className={`btnSmall ${s.off}`} disabled={busy}
                                            onClick={() => void act(() => unscrapBuggy(b.id))}>
                                        Ongedaan maken
                                    </button>
                                </BuggyTableRow>
                            )}
                        </BuggyTable>
                    )}
                </section>

                {scrapProposal && (
                    <ScrapReasonModal
                        buggy={scrapProposal.buggy}
                        isAdmin={isAdmin}
                        busy={busy}
                        onClose={() => setScrapProposal(null)}
                        onSubmit={async (reason) => {
                            const error = await act(() => scrapProposal.propose(reason));
                            if (!error) setScrapProposal(null);
                            return error;
                        }}
                    />
                )}
            </Container>
        </div>
    );
}

type Act = (change: () => Promise<unknown>) => Promise<string | null>;

interface ScrapProposal {
    buggy: Buggy;
    propose: (reason: string) => Promise<unknown>;
}

const SCRAP_REASON_MAX = 500; // Backend SCRAP_REASON_MAX

/** Asks why a buggy should be taken out of use; the admin sees the reason in "Buiten gebruik". */
function ScrapReasonModal({buggy, isAdmin, busy, onClose, onSubmit}: {
    buggy: Buggy;
    /** An admin decides themselves: no "proposal", it goes straight to Buiten gebruik. */
    isAdmin: boolean;
    busy: boolean;
    onClose: () => void;
    /** Resolves to the error message, or null once the proposal is sent. */
    onSubmit: (reason: string) => Promise<string | null>;
}) {
    const [reason, setReason] = useState("");
    // Shown in the popup itself: it stays open on an error, so the reason isn't lost
    const [error, setError] = useState<string | null>(null);
    const submit = async (e: FormEvent) => {
        e.preventDefault();
        if (!reason.trim()) return;
        setError(null);
        setError(await onSubmit(reason.trim()));
    };

    return (
        <Modal title="Buiten gebruik stellen" onClose={onClose}>
            <form className={s.reasonForm} onSubmit={(e) => void submit(e)}>
                <label htmlFor="scrap-reason">Waarom moet &ldquo;{buggy.name}&rdquo; buiten gebruik?</label>
                <textarea
                    id="scrap-reason"
                    rows={4}
                    required
                    maxLength={SCRAP_REASON_MAX}
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                    autoFocus
                    aria-describedby={error ? "scrap-reason-error" : undefined}
                />
                <ErrorText id="scrap-reason-error" className={s.modalError}>{error}</ErrorText>
                <div className={s.actions}>
                    <button className="btnSmall" type="submit" disabled={busy || !reason.trim()}>
                        {isAdmin ? "Buiten gebruik stellen" : "Voorstellen"}
                    </button>
                    <button className={`btnSmall ${s.off}`} type="button" onClick={onClose}>
                        Annuleren
                    </button>
                </div>
            </form>
        </Modal>
    );
}

const NEXT_STEP: Partial<Record<RentalStatus, { status: RentalStatus; label: string }>> = {
    gereserveerd: {status: "klaar", label: "Klaar"},
    klaar: {status: "opgehaald", label: "Opgehaald"},
    opgehaald: {status: "terug", label: "Terug binnen"},
};

function RentalTable({rentals, empty = "Niets te doen in deze stap.", showStatus, isAdmin, busy, act}: {
    rentals: StaffRental[];
    empty?: string;
    showStatus?: boolean;  // for a tab that mixes statuses
    isAdmin: boolean;
    busy: boolean;
    act: Act
}) {
    const { confirm, dialog } = useConfirm();
    const here = useHere();
    if (!rentals.length) return <p className={s.message}>{empty}</p>;

    return (
        <div className={s.tableWrap}>
            {dialog}
            <table className={s.table}>
                <thead>
                <tr>
                    <th scope="col">Buggy</th>
                    <th scope="col">Locatie</th>
                    <th scope="col">Gezin</th>
                    <th scope="col">Periode</th>
                    <th scope="col">Actie</th>
                </tr>
                </thead>
                <tbody>
                {rentals.map((r) => {
                    const next = NEXT_STEP[r.status];
                    const overdue = r.status === "opgehaald" && r.endDate !== null && r.endDate < todayIso();
                    return (
                        <tr key={r.id}>
                            <td>
                                <Link to={`/admin/buggies/${r.buggy.id}`} state={{from: here}}>{r.buggy.name}</Link>
                                <div className={s.code}>{r.buggy.code}</div>
                            </td>
                            <td>{r.buggy.zone}</td>
                            <td>
                                {r.contactName}
                                <div className={s.muted}>{formatPhone(r.phone)}</div>
                                {r.email && <div className={s.muted}>{r.email}</div>}
                                {(r.babytheek || r.municipality) && (
                                    <div className={s.muted}>
                                        {[r.babytheek, r.municipality].filter(Boolean).join(" · ")}
                                    </div>
                                )}
                                {isAdmin && r.orderId !== null && (
                                    <div><Link to={`/admin/bestellingen/${r.orderId}`}>Bestelling #{r.orderId}</Link></div>
                                )}
                            </td>
                            <td>
                                {formatDate(r.startDate)} – {formatDate(r.endDate)}
                                {overdue && <div className={s.overdue}>Te laat terug</div>}
                                {showStatus && <div className={s.muted}>{rentalStatusLabels[r.status]}</div>}
                            </td>
                            <td>
                                <div className={s.actions}>
                                    {next && (
                                        <button className="btnSmall" disabled={busy}
                                                aria-label={`${next.label}: ${r.buggy.name}`}
                                                onClick={() => void act(() => setRentalStatus(r.id, next.status))}>
                                            {next.label}
                                        </button>
                                    )}
                                    {isAdmin && (r.status === "gereserveerd" || r.status === "klaar") && (
                                        <button
                                            className={`btnSmall ${s.off}`}
                                            disabled={busy}
                                            aria-label={`Annuleren: reservatie van ${r.buggy.name}`}
                                            onClick={async () => {
                                                const text = `Reservatie van "${r.buggy.name}" voor ${r.contactName} annuleren?`;
                                                if (await confirm({text, confirmLabel: "Reservatie annuleren"})) {
                                                    void act(() => setRentalStatus(r.id, "geannuleerd"));
                                                }
                                            }}
                                        >
                                            Annuleren
                                        </button>
                                    )}
                                </div>
                            </td>
                        </tr>
                    );
                })}
                </tbody>
            </table>
        </div>
    );
}

/** Buggy tabs: same table as the rental tabs, with one column that differs per tab. */
/** This werkplaats tab, so "Terug" on the buggy page comes back to it (sent as Link state `from`). */
function useHere(): string {
    const {pathname, search} = useLocation();
    return pathname + search;
}

function BuggyTable({buggies, detail, extra, empty, children}: {
    buggies: Buggy[];
    detail: string;
    extra?: string;  // header of a last column after Actie, past the header line (only read by screen readers)
    empty: string;
    children: (buggy: Buggy) => ReactNode;
}) {
    if (!buggies.length) return <p className={s.message}>{empty}</p>;

    return (
        <div className={s.tableWrap}>
            <table className={s.table}>
                <thead>
                <tr>
                    <th scope="col">Buggy</th>
                    <th scope="col">Locatie</th>
                    <th scope="col">{detail}</th>
                    {/* with an extra column, Actie is only as wide as its buttons: the header line stops there */}
                    <th scope="col" className={extra ? s.fit : undefined}>Actie</th>
                    {extra && <th scope="col" className={s.outside}><span className="visuallyHidden">{extra}</span></th>}
                </tr>
                </thead>
                <tbody>{buggies.map(children)}</tbody>
            </table>
        </div>
    );
}

function BuggyTableRow({buggy, detail, extra, children}: {
    buggy: Buggy;
    detail: ReactNode;
    extra?: ReactNode;  // last column, after Actie
    children: ReactNode;
}) {
    const here = useHere();
    return (
        <tr>
            <td>
                <Link to={`/admin/buggies/${buggy.id}`} state={{from: here}}>{buggy.brand} - {buggy.name}</Link>
                <div className={s.code}>{buggy.code}</div>
            </td>
            <td>{buggy.zone}</td>
            <td>{detail}</td>
            <td>
                <div className={s.actions}>{children}</div>
            </td>
            {extra && (
                <td className={s.outside}>
                    <div className={s.actions}>{extra}</div>
                </td>
            )}
        </tr>
    );
}

/** Opens the printable passport without going through the buggy detail. */
function PassportButton({buggy}: { buggy: Buggy }) {
    const navigate = useNavigate();
    return (
        <button className={`btnSmall ${s.off} ${s.passport}`} type="button"
                aria-label={`Paspoort: ${buggy.name}`}
                onClick={() => navigate(`/admin/buggies/${buggy.id}/paspoort`)}>
            Paspoort
        </button>
    );
}

const Done = () => (
    <span className={s.done}>
        <span aria-hidden="true"> ✓</span>
        <span className="visuallyHidden"> (gedaan)</span>
    </span>
);

/** Repair and cleaning start ticked (todo); untick what isn't needed. */
function Inspection({buggy, busy, act, askScrap}: {
    buggy: Buggy;
    busy: boolean;
    act: Act;
    askScrap: (proposal: ScrapProposal) => void;
}) {
    const [needsRepair, setNeedsRepair] = useState(buggy.needsRepair);
    const [needsCleaning, setNeedsCleaning] = useState(buggy.needsCleaning);
    const result = needsRepair || needsCleaning ? "naar onderhoud" : "terug beschikbaar";

    return (
        <BuggyTableRow buggy={buggy} extra={
            <PassportButton buggy={buggy}/>
        } detail={
            <fieldset className={s.checks}>
                <legend className="visuallyHidden">Te doen</legend>
                <label>
                    <input type="checkbox" checked={needsRepair}
                           onChange={(e) => setNeedsRepair(e.target.checked)}/> Herstellen
                </label>
                <label>
                    <input type="checkbox" checked={needsCleaning}
                           onChange={(e) => setNeedsCleaning(e.target.checked)}/> Kuisen
                </label>
            </fieldset>
        }>
                <button className="btnSmall" disabled={busy}
                        onClick={() => void act(() => inspectBuggy(buggy.id, {needsRepair, needsCleaning}))}>
                    Nagekeken: {result}
                </button>
                <button
                    className={`btnSmall ${s.off}`}
                    disabled={busy}
                    onClick={() => askScrap({
                        buggy,
                        propose: (scrapReason) => inspectBuggy(buggy.id, {
                            needsRepair,
                            needsCleaning,
                            proposeScrap: true,
                            scrapReason,
                        }),
                    })}
                >
                    Buiten gebruik stellen
                </button>
        </BuggyTableRow>
    );
}
