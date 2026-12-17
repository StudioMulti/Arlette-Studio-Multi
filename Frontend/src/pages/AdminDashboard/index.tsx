import { useState } from "react";
import { Link } from "react-router-dom";
import { getBuggies, getDashboard, getSettings, setBuggyStatus } from "@/api";
import type { Buggy, BuggyStatus, Role } from "@/api/types";
import { useAuth } from "@/context/AuthContext";
import Container from "@/components/Container";
import ErrorText from "@/components/ErrorText";
import { useApi } from "@/hooks/useApi";
import { errorMessage } from "@/lib/errors";
import { formatEuros } from "@/lib/format";
import { statusLabels } from "@/lib/labels";
import Warnings from "./Warnings";
import s from "./style.module.css";

/**
 * Status tiles; gereserveerd = reserved by an order, onderhoud = te herstellen + in reparatie (one tile, named
 * like the werkplaats tab). Uitgeleend is for admins only.
 */
type TileId = "gereserveerd" | "uitgeleend" | "te_herstellen" | "in_reparatie" | "beschikbaar";
const TILES: { id: TileId; label: string; statuses: BuggyStatus[]; to: string; adminOnly?: boolean }[] = [
  { id: "gereserveerd", label: "Reservaties", statuses: ["gereserveerd"], to: "/admin/werkplaats?tab=reservaties" },
  { id: "uitgeleend", label: "Uitgeleend", statuses: ["uitgeleend"], to: "/admin/werkplaats?tab=uitgeleend", adminOnly: true },
  { id: "te_herstellen", label: "Te herstellen", statuses: ["te_herstellen"], to: "/admin/werkplaats?tab=onderhoud" },
  { id: "in_reparatie", label: "Onderhoud", statuses: ["in_reparatie"], to: "/admin/werkplaats?tab=onderhoud" },
  { id: "beschikbaar", label: "Beschikbaar", statuses: ["beschikbaar"], to: "/admin/werkplaats?tab=beschikbaar" },
];
/** The repair list's select: both repair statuses read as Onderhoud, the difference stays visible. */
const SELECT_LABELS: Partial<Record<BuggyStatus, string>> = {
  te_herstellen: "Onderhoud: te herstellen",
  in_reparatie: "Onderhoud: in reparatie",
};

const REPAIR: BuggyStatus[] = ["te_herstellen", "in_reparatie"];
/** What the repair list's select can switch to; "uitgeleend" only comes from rentals. */
const SELECTABLE: BuggyStatus[] = ["te_herstellen", "in_reparatie", "beschikbaar"];


const ACCOUNT_LABELS: Record<Role, string> = {
  admin: "Admins",
  technieker: "Medewerkers Arlette",
  vrijwilliger: "Vrijwilligers Babytheek",
};

/** Dashboard for admins and techniekers: shortcut cards, the repair list and the status tiles. */
export default function AdminDashboard() {
  const { user } = useAuth();
  const isAdmin = user?.role === "admin";
  const stats = useApi(() => getDashboard(), []);

  return (
    <div>
      <Container>
        <div className={s.heading}>
          <h1>Welkom{user ? `, ${user.firstName}` : ""}</h1>
          <p>
            Hieronder vind je een overzicht van alles
            <br />
            wat je moet weten als {isAdmin ? "admin" : "technieker"}.
          </p>
          {/* A technieker has no prices, so no catalogue */}
          {isAdmin && (
            <Link className="btn" to="/catalogus">
              Naar catalogus
            </Link>
          )}
        </div>

        <div className={s.overview}>
          <Warnings isAdmin={isAdmin} />

          <div className={s.cards}>
            <WorkshopCard buggies={stats.data?.buggies} />
            {isAdmin ? <AdminCards accounts={stats.data?.accounts} /> : <TechniekerCards />}
          </div>
        </div>

        <RepairList
          isAdmin={isAdmin}
          onChange={stats.retry}
          counts={stats.data?.buggies}
          countsError={stats.error}
        />
      </Container>
    </div>
  );
}

function AdminCards({ accounts }: { accounts?: Record<Role, number> }) {
  const { data: settings } = useApi(() => getSettings(), []);

  return (
    <>
      <section className={s.card}>
        <h2>Accounts</h2>
        <ul className={s.accounts}>
          {(Object.keys(ACCOUNT_LABELS) as Role[]).map((role) => (
            <li key={role}>
              <Link className={s.roleLink} to={`/admin/vrijwilligers?rol=${role}`}>
                {ACCOUNT_LABELS[role]}
              </Link>
              <strong>{accounts ? accounts[role] : "–"}</strong>
            </li>
          ))}
        </ul>
        <div className={s.buttons}>
          <Link className="btn" to="/admin/vrijwilligers">
            Alle accounts
          </Link>
        </div>
      </section>

      <section className={s.card}>
        <h2>Instellingen</h2>
        <dl className={s.settings}>
          <dt>Minimumprijs per dag</dt>
          <dd>{settings ? formatEuros(settings.minimumPrice ?? 0) : "–"}</dd>
          <dt>Verhuur buffer</dt>
          <dd>{settings ? `${settings.bufferDays}–${settings.maxBufferDays} dagen` : "–"}</dd>
          <dt>Max. huurtermijn</dt>
          <dd>{settings ? `${settings.maxRentalDays} ${settings.maxRentalDays === 1 ? "dag" : "dagen"}` : "–"}</dd>
        </dl>
        <div className={s.buttons}>
          <Link className="btn" to="/admin/website">
            Aanpassen
          </Link>
        </div>
      </section>

      <section className={s.card}>
        <h2>Catalogusbeheer</h2>
        <p>Buggy&rsquo;s in de catalogus toevoegen, aanpassen en verwijderen.</p>
        <div className={s.buttons}>
          <Link className="btn" to="/admin/buggies">
            Beheren
          </Link>
        </div>
      </section>

      <section className={s.card}>
        <h2>Gezinnen</h2>
        <p>Gezinnen die een buggy huurden opzoeken en hun gegevens exporteren.</p>
        <div className={s.buttons}>
          <Link className="btn" to="/admin/gezinnen">
            Alle gezinnen
          </Link>
        </div>
      </section>
    </>
  );
}

/** Shortcut to the werkplaats, with what is waiting there. */
function WorkshopCard({ buggies }: { buggies?: Record<BuggyStatus, number> }) {
  const waiting: [BuggyStatus, string][] = [
    ["intake", "Intake"],
    ["gereserveerd", "Reservaties"],
    ["te_inspecteren", "Inspectie"],
    ["af_te_schrijven", "Buiten gebruik"],
  ];
  return (
    <section className={`${s.card}`}>
      <h2>Werkplaats</h2>
      <ul className={s.accounts}>
        {waiting.map(([status, text]) => (
          <li key={status}>
            <span>{text}</span>
            <strong>{buggies ? buggies[status] : "–"}</strong>
          </li>
        ))}
      </ul>
      <div className={s.buttons}>
        <Link className="btn" to="/admin/werkplaats">
          Openen
        </Link>
      </div>
    </section>
  );
}

function TechniekerCards() {
  return (
    <>
      <section className={s.card}>
        <h2>Buggy&rsquo;s</h2>
        <p>Status, fiche en foto&rsquo;s bijwerken, nieuwe buggy&rsquo;s invoeren, paspoorten afdrukken.</p>
        <div className={s.buttons}>
          <Link className="btn" to="/admin/buggies/nieuw">
            Nieuwe buggy
          </Link>
          <Link className="btn btnOutline" to="/admin/buggies">
            Alle buggy&rsquo;s
          </Link>
        </div>
      </section>
    </>
  );
}

/** Buggies waiting for or in repair; the status select saves right away. */
function RepairList({
  isAdmin,
  onChange,
  counts,
  countsError,
}: {
  isAdmin: boolean;
  onChange: () => void;
  counts?: Record<BuggyStatus, number>;
  countsError: string | null;
}) {
  const { data, error, loading } = useApi(() => getBuggies({ all: true, status: REPAIR }), []);
  // Local copy so a buggy set to "beschikbaar" can leave the open list without a refetch
  const [changed, setChanged] = useState<Record<number, Buggy>>({});
  const [saveError, setSaveError] = useState<string | null>(null);

  const rows = (data ?? [])
    .map((b) => changed[b.id] ?? b)
    .filter((b) => REPAIR.includes(b.status));

  const change = async (buggy: Buggy, status: BuggyStatus): Promise<void> => {
    setSaveError(null);
    try {
      const updated = await setBuggyStatus(buggy.id, status);
      setChanged((c) => ({ ...c, [buggy.id]: updated }));
      onChange();
    } catch (err) {
      setSaveError(errorMessage(err));
    }
  };

  return (
    <section className={s.repair}>
      <h2>Overzicht buggy&rsquo;s</h2>

      <div className={s.tiles} role="group" aria-label="Buggy’s per status">
        {TILES.filter((tile) => isAdmin || !tile.adminOnly).map((tile) => {
          const label = (
            <>
              <span>{tile.label}:</span>
              <strong className={s.count}>
                {counts ? tile.statuses.reduce((sum, status) => sum + counts[status], 0) : "–"}
              </strong>
            </>
          );
          // Every tile opens its werkplaats tab
          return (
            <Link key={tile.id} className={`${s.tile} ${s[tile.id]}`} to={tile.to}>
              {label}
            </Link>
          );
        })}
      </div>

      {loading && <p className={s.message}>Laden…</p>}
      <ErrorText className={s.message}>{countsError ?? error ?? saveError}</ErrorText>

      {data && (
        <ul className={s.rows}>
          {rows.map((buggy) => (
            <li key={buggy.id} className={s.row}>
              <div>
                <h3>Code:</h3>
                <p className={s.code}>{buggy.code}</p>
              </div>
              <div>
                <h3>Buggy:</h3>
                <Link to={`/admin/buggies/${buggy.id}`}>
                  {buggy.brand} {buggy.name}
                </Link>
              </div>
              <div>
                <h3>Locatie:</h3>
                <p>{buggy.zone}</p>
              </div>
              <span className={s.selectWrap}>
                <select
                  className={`${s.statusSelect} ${s[buggy.status]}`}
                  aria-label={`Status van ${buggy.name}`}
                  value={buggy.status}
                  onChange={(e) => void change(buggy, e.target.value as BuggyStatus)}
                >
                  {SELECTABLE.map((status) => (
                    <option key={status} value={status}>
                      {SELECT_LABELS[status] ?? statusLabels[status]}
                    </option>
                  ))}
                </select>
                <svg className={s.chevron} viewBox="0 0 12 8" aria-hidden="true">
                  <path d="M1 1l5 5 5-5" />
                </svg>
              </span>
            </li>
          ))}
        </ul>
      )}
      {data && rows.length === 0 && <p className={s.message}>Niets te doen in deze lijst.</p>}

    </section>
  );
}
