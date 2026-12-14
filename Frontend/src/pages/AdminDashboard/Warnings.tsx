import { useState } from "react";
import { Link } from "react-router-dom";
import { confirmMinimumPrice, getBuggies, getSettings } from "@/api";
import ErrorText from "@/components/ErrorText";
import { useApi } from "@/hooks/useApi";
import { activeBuggies, minimumPriceCheckDue, missingInfo } from "@/lib/buggyWarnings";
import { errorMessage } from "@/lib/errors";
import { NO_COLOR } from "@/lib/filters";
import { formatEuros } from "@/lib/format";
import s from "./style.module.css";

/**
 * Banners for what still needs doing: buggies without a colour or with an incomplete fiche (admin and technieker),
 * and the yearly minimum-price check (admin only: prices are not for techniekers).
 */
export default function Warnings({ isAdmin }: { isAdmin: boolean }) {
  const { data: buggies } = useApi(() => getBuggies({ all: true }), []);
  const settings = useApi(() => (isAdmin ? getSettings() : Promise.resolve(null)), [isAdmin]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const active = activeBuggies(buggies ?? []);
  const noColour = active.filter((b) => b.color === null);
  const incomplete = active.map((b) => ({ buggy: b, missing: missingInfo(b) })).filter((w) => w.missing.length);
  const priceDue = isAdmin && settings.data !== null && minimumPriceCheckDue(settings.data.minimumPriceCheckedAt);

  const confirm = async (): Promise<void> => {
    setBusy(true);
    setError(null);
    try {
      await confirmMinimumPrice();
      settings.retry();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  if (!priceDue && !noColour.length && !incomplete.length) return null;

  return (
    <section className={s.warnings} aria-labelledby="warnings-title">
      <h2 id="warnings-title">Bekijk dringend</h2>
      {priceDue && settings.data && (
        <div className={s.warning} role="status">
          <p>
            De huidige minimumprijs is {formatEuros(settings.data.minimumPrice ?? 0)}. Is deze nog actueel?
          </p>
          <div className={s.warningActions}>
            <button className="btnSmall" type="button" disabled={busy} onClick={() => void confirm()}>
              Ja
            </button>
            <Link className={`btnSmall ${s.warningOff}`} to="/admin/website">
              Nee, pas aan
            </Link>
          </div>
          <ErrorText className={s.warningError}>{error}</ErrorText>
        </div>
      )}

      {noColour.length > 0 && (
        <div className={s.warning} role="status">
          <p>
            {noColour.length} buggy{noColour.length === 1 ? "" : "'s"} zonder kleur: ze vallen weg als een gezin op
            kleur filtert.
          </p>
          <div className={s.warningActions}>
            <Link className="btnSmall" to={`/admin/buggies?kleur=${NO_COLOR}`}>
              Toon
            </Link>
          </div>
        </div>
      )}

      {incomplete.length > 0 && (
        <details className={s.warning}>
          <summary>
            {incomplete.length} buggy{incomplete.length === 1 ? "" : "'s"} met ontbrekende info
          </summary>
          <ul className={s.warningList}>
            {incomplete.map(({ buggy, missing }) => (
              <li key={buggy.id}>
                <Link to={`/admin/buggies/${buggy.id}`}>{buggy.name}</Link>{" "}
                <span className={s.warningCode}>{buggy.code}</span>: {missing.join(", ")}
              </li>
            ))}
          </ul>
        </details>
      )}
    </section>
  );
}
