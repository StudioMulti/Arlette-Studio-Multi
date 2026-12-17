import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import BackButton from "@/components/BackButton";
import Container from "@/components/Container";
import type { ErrorKind } from "@/lib/errors";
import s from "./style.module.css";

interface Copy {
  tag: string;
  title: string;
  text: string;
}

/** Fixed, customer-friendly copy. Never put error.message or other technical detail here. */
const COPY: Record<ErrorKind, Copy> = {
  notFound: {
    tag: "Fout 404",
    title: "Deze pagina bestaat niet",
    text: "De link is misschien verouderd of er zit een typfout in het adres. Geen zorgen: er is niets verloren gegaan.",
  },
  forbidden: {
    tag: "Geen toegang",
    title: "Geen toegang",
    text: "Je hebt geen rechten voor deze pagina. Denk je dat dit niet klopt? Vraag het een beheerder.",
  },
  offline: {
    tag: "Geen verbinding",
    title: "Geen verbinding",
    text: "We kunnen de server niet bereiken. Controleer je internetverbinding en probeer het opnieuw.",
  },
  crash: {
    tag: "Er ging iets mis",
    title: "Er ging iets mis",
    text: "Deze pagina kon niet geladen worden. Probeer het opnieuw.",
  },
};

interface Props {
  kind: ErrorKind;
  /** Override the title, e.g. "Buggy niet gevonden". */
  title?: string;
  /** Override the explanation. Must be written for customers. */
  text?: string;
  /** Shows "Opnieuw proberen" (crash / offline). Defaults to reloading the page. */
  onRetry?: () => void;
  /** Where the main button goes; "/" sends each role to its own home page. */
  homeTo?: string;
  homeLabel?: string;
}

/**
 * Full-page error: 404, no access, no connection or a crashed page.
 * Same layout as the order result page (message left, illustration right).
 */
export default function ErrorPage({ kind, title, text, onRetry, homeTo = "/", homeLabel = "Naar startpagina" }: Props) {
  const copy = COPY[kind];
  const canRetry = kind === "crash" || kind === "offline";

  return (
    <Container>
      <div className={s.layout}>
        <section className={s.message} role="alert">
          <Icon kind={kind} />
          <p className={s.tag}>{copy.tag}</p>
          <h1>{title ?? copy.title}</h1>
          <p>{text ?? copy.text}</p>
          <div className={s.actions}>
            {canRetry ? (
              <>
                <button className={`btn ${s.wide}`} type="button" onClick={onRetry ?? (() => window.location.reload())}>
                  Opnieuw proberen
                </button>
                <Link className={`btn btnOutline ${s.wide}`} to={homeTo}>{homeLabel}</Link>
              </>
            ) : (
              <>
                <Link className={`btn ${s.wide}`} to={homeTo}>{homeLabel}</Link>
                <BackButton label="Vorige pagina" />
              </>
            )}
          </div>
          <p className={s.help}>Blijft dit gebeuren? Neem contact op met de uitleendienst.</p>
        </section>
        {/* Same pink buggy as the order page; its confetti is arranged into a question mark. */}
        <img className={s.illustration} src="/assets/errorBuggy.svg" alt="" />
      </div>
    </Container>
  );
}

/** Stroked-circle icons, same style as the order result page. */
function Icon({ kind }: { kind: ErrorKind }) {
  const paths: Record<ErrorKind, ReactNode> = {
    notFound: <><circle cx="29" cy="29" r="13" /><path d="M38 38l9 9" /></>,
    forbidden: <><rect x="20" y="30" width="24" height="16" rx="3" /><path d="M25 30v-5a7 7 0 0 1 14 0v5" /></>,
    offline: <><path d="M18 30q14-12 28 0M24 37q8-6 16 0" /><path d="M32 44v.5" /><path d="M20 20l24 26" /></>,
    crash: <><path d="M32 19v16" /><path d="M32 44v.5" /></>,
  };
  return (
    <svg className={s.icon} viewBox="0 0 64 64" aria-hidden="true">
      <circle cx="32" cy="32" r="28" />
      {paths[kind]}
    </svg>
  );
}
