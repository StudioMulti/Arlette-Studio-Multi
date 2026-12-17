import { Link, Navigate, useLocation } from "react-router-dom";
import type { Order } from "@/api/types";
import BackButton from "@/components/BackButton";
import Container from "@/components/Container";
import { formatDateNl } from "@/lib/format";
import s from "./style.module.css";

type ResultState =
  | { order: Order; names: Record<number, string> }
  | { error: string };

/** After "Bestelling plaatsen": "Hoera!!!" on success, or the error that stopped the order. */
export default function OrderResultPage() {
  const state = useLocation().state as ResultState | null;
  if (!state) return <Navigate to="/catalogus" replace />;

  return (
    <Container>
      <div className={s.layout}>
        {"order" in state ? <Success {...state} /> : <Failure error={state.error} />}
        <Illustration />
      </div>
    </Container>
  );
}

function Success({ order, names }: { order: Order; names: Record<number, string> }) {
  return (
    <section className={s.message} role="status">
      <svg className={`${s.icon} ${s.ok}`} viewBox="0 0 64 64" aria-hidden="true">
        <circle cx="32" cy="32" r="28" />
        <path d="M19 33l9 9 17-19" />
      </svg>
      <h1>Hoera!!!</h1>
      <p>
        Je reservatie is succesvol geregistreerd<br/>en wordt zo snel mogelijk verwerkt.</p>
        <p>
          Er is een bevestiging verstuurd naar <strong>{order.email}</strong>. Zodra de buggy klaar staat, krijg je een e-mail.
      </p>
      <ul className={s.items}>
        {order.items.map((item) => (
          <li key={item.rentalId}>
            <strong>{names[item.buggyId] ?? `Buggy ${item.buggyId}`}</strong>:{" "}
            {formatDateNl(item.startDate)} tot {formatDateNl(item.endDate)}
          </li>
        ))}
      </ul>
      <Link className="btn" to="/catalogus">Terug</Link>
    </section>
  );
}

function Failure({ error }: { error: string }) {
  return (
    <section className={s.message} role="alert">
      <svg className={`${s.icon} ${s.fail}`} viewBox="0 0 64 64" aria-hidden="true">
        <circle cx="32" cy="32" r="28" />
        <path d="M22 22l20 20M42 22L22 42" />
      </svg>
      <h1>Oeps…</h1>
      <p>Je reservatie kon niet geplaatst worden. Je winkelwagen is bewaard, dus je kunt het meteen opnieuw proberen.</p>
      <p className={s.detail}>{error}</p>
      <div className={s.actions}>
        <Link className={`btn ${s.wide}`} to="/winkelwagen">Naar winkelwagen</Link>
        <BackButton label="Terug" />
      </div>
    </section>
  );
}

/** Pink buggy with coloured confetti: a recoloured copy of the login page's loginBuggy.svg. */
function Illustration() {
  return <img className={s.illustration} src="/assets/confirmationBuggy.svg" alt="" />;
}
