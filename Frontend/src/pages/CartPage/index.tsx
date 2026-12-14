import { useEffect, useId, useRef, useState, type SyntheticEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { createOrder, getBuggy, getSettings } from "@/api";
import BackButton from "@/components/BackButton";
import BuggyFrame from "@/components/BuggyFrame";
import Calendar from "@/components/Calendar";
import ConfirmDialog from "@/components/ConfirmDialog";
import Container from "@/components/Container";
import FormField from "@/components/FormField";
import { CalendarIcon } from "@/components/Icons";
import ErrorText from "@/components/ErrorText";
import { useCart, type CartItem } from "@/context/CartContext";
import { useApi } from "@/hooks/useApi";
import { useDismiss } from "@/hooks/useDismiss";
import { useMediaQuery } from "@/hooks/useMediaQuery";
import { errorFields, errorMessage } from "@/lib/errors";
import { addMonths, formatDateNl, formatEuros, formatPhone } from "@/lib/format";
import { clampMonths, monthlyPrice, contactErrors, formatMonths, rentalMonthOptions, rentalPrice, startDateRange } from "@/lib/rental";
import s from "./style.module.css";

/** "Winkelwagen": the volunteer's list; places one reservation for every buggy in it. */
export default function CartPage() {
  const cart = useCart();
  const navigate = useNavigate();
  const { data: settings } = useApi(getSettings, []);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [privacyInformed, setPrivacyInformed] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const privacyErrorId = useId();

  // The cart keeps a buggy's price from when it was added; refetch so a changed price (e.g. a raised minimum) shows
  // before ordering. A buggy that fails to load keeps its stored values; the order itself is priced by the server.
  const ids = cart.items.map((i) => i.buggyId).join(",");
  const fresh = useApi(
    () => Promise.all(cart.items.map((i) => getBuggy(i.buggyId).catch(() => null))),
    [ids],
  );
  const { updateItem } = cart;
  useEffect(() => {
    for (const buggy of fresh.data ?? []) {
      if (buggy?.pricePerDay !== undefined) {
        updateItem(buggy.id, { pricePerDay: buggy.pricePerDay, maxRentalMonths: buggy.maxRentalMonths });
      }
    }
  }, [fresh.data, updateItem]);
  const refreshing = fresh.loading && cart.items.length > 0;

  const { min: minDate, max: maxDate } = startDateRange(settings);
  const maxRentalDays = settings?.maxRentalDays ?? Infinity; // no limit only while loading
  // Each item's months as allowed by its start date and the admin's "Max huurtermijn" (what the user sees and orders)
  const periods = cart.items.map((item) => {
    const options = rentalMonthOptions(item.maxRentalMonths, item.startDate, maxRentalDays);
    return { options, months: clampMonths(item.months, options) };
  });
  const prices = cart.items.map((item, i) => rentalPrice(item.pricePerDay, item.startDate, periods[i].months));
  const total = prices.reduce((sum, p) => sum + p.total, 0);

  function setContact(patch: Partial<typeof cart.contact>) {
    cart.setContact(patch);
    setErrors((e) => Object.fromEntries(Object.entries(e).filter(([key]) => !(key in patch))));
  }

  function handleSubmit(e: SyntheticEvent<HTMLFormElement>) {
    e.preventDefault();
    const next: Record<string, string> = { ...contactErrors(cart.contact) };
    cart.items.forEach((item, i) => {
      if (item.startDate < minDate) next[`items.${i}.startDate`] = `Kies een startdatum vanaf ${formatDateNl(minDate)}`;
      else if (maxDate && item.startDate > maxDate) next[`items.${i}.startDate`] = `Kies een startdatum tot ${formatDateNl(maxDate)}`;
      if (!periods[i].months) next[`items.${i}.months`] = "Deze buggy kan niet zo lang uitgeleend worden";
    });
    if (!privacyInformed) next.privacy = "Breng de klant eerst op de hoogte van de privacyverklaring";
    setErrors(next);
    if (Object.keys(next).length) return;
    setConfirming(true);
  }

  async function placeOrder() {
    setConfirming(false);
    setSubmitting(true);
    try {
      const order = await createOrder({
        ...cart.contact,
        phone: cart.contact.phone.replace(/ /g, ""),
        items: cart.items.map(({ buggyId, startDate }, i) => ({ buggyId, startDate, months: periods[i].months })),
      });
      const names = Object.fromEntries(cart.items.map((i) => [i.buggyId, i.name]));
      cart.clear();
      navigate("/winkelwagen/bevestiging", { state: { order, names } });
    } catch (err) {
      const fields = errorFields(err);
      if (fields) {
        setErrors(fields);
      } else {
        navigate("/winkelwagen/bevestiging", { state: { error: errorMessage(err) } });
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Container>
      <div className={s.page}>
        <BackButton label="Terug" />
        <h1>Afronding reservatie</h1>

        {cart.items.length === 0 ? (
          <div className={s.empty}>
            <p>Uw winkelwagen is leeg.</p>
            <Link className="btn" to="/catalogus">Naar catalogus</Link>
          </div>
        ) : (
          <form className={s.layout} onSubmit={handleSubmit} noValidate>
            <ul className={s.items}>
              {cart.items.map((item, i) => (
                <CartRow
                  key={item.buggyId}
                  item={item}
                  pricePerDay={item.pricePerDay}
                  minDate={minDate}
                  maxDate={maxDate}
                  months={periods[i].months}
                  monthOptions={periods[i].options}
                  maxRentalDays={maxRentalDays}
                  errors={{
                    buggy: errors[`items.${i}.buggyId`],
                    startDate: errors[`items.${i}.startDate`],
                    months: errors[`items.${i}.months`],
                  }}
                />
              ))}
            </ul>

            <section className={s.summary} aria-label="Overzicht">
              <h2>Overzicht</h2>
              <p className={s.count}>Totaal artikelen ({cart.items.length})</p>
              <ul className={s.periods}>
                {cart.items.map((item, i) => (
                  <li key={item.buggyId}>
                    <span className={s.itemName}>{item.name}</span>
                    <span className={s.itemCalc}>
                      {formatEuros(prices[i].total / (periods[i].months || 1))} × {periods[i].months} = {formatEuros(prices[i].total)}
                    </span>
                  </li>
                ))}
              </ul>
              <hr />
              <p className={s.total}>Totaal te betalen: {formatEuros(total)}</p>

              <div className={s.contact}>
                <h2>Gegevens</h2>
                <FormField
                  label="Contactnaam"
                  name="contactName"
                  autoComplete="name"
                  placeholder="Jan Peeters"
                  required
                  value={cart.contact.contactName}
                  error={errors.contactName}
                  onChange={(e) => setContact({ contactName: e.target.value })}
                />
                <FormField
                  label="E-mail"
                  name="email"
                  type="email"
                  autoComplete="email"
                  placeholder="naam@voorbeeld.be"
                  required
                  value={cart.contact.email}
                  error={errors.email}
                  onChange={(e) => setContact({ email: e.target.value })}
                />
                <FormField
                  label="Telefoonnummer"
                  name="phone"
                  type="tel"
                  autoComplete="tel"
                  inputMode="tel"
                  placeholder="+32 470 12 34 56"
                  maxLength={16}
                  required
                  value={cart.contact.phone}
                  error={errors.phone}
                  onChange={(e) => setContact({ phone: formatPhone(e.target.value) })}
                />
              </div>

              <label className={s.privacy}>
                <input
                  type="checkbox"
                  checked={privacyInformed}
                  aria-invalid={errors.privacy ? true : undefined}
                  aria-describedby={errors.privacy ? privacyErrorId : undefined}
                  onChange={(e) => {
                    setPrivacyInformed(e.target.checked);
                    setErrors((e) => Object.fromEntries(Object.entries(e).filter(([key]) => key !== "privacy")));
                  }}
                />
                <span>
                  Ik heb de klant op de hoogte gebracht van de{" "}
                  <Link to="/privacy" target="_blank" rel="noreferrer">
                    privacyverklaring<span className="visuallyHidden"> (opent in een nieuw venster)</span>
                  </Link>
                </span>
              </label>
              <ErrorText className={s.error} id={privacyErrorId}>{errors.privacy}</ErrorText>

              <ErrorText className={s.error}>{errors.items}</ErrorText>
              <button className={`btn ${s.submit}`} type="submit" disabled={submitting || refreshing} aria-busy={submitting}>
                {submitting && <span className={s.spinner} aria-hidden="true" />}
                {submitting ? "Versturen…" : "Bestelling plaatsen"}
              </button>
            </section>
          </form>
        )}
        {confirming && (
          <ConfirmDialog
            icon={false}
            text={"U staat op het punt een bestelling te plaatsen.\nWeet u zeker dat u wilt doorgaan?"}
            confirmLabel="Bestelling afronden"
            onConfirm={() => void placeOrder()}
            onCancel={() => setConfirming(false)}
          />
        )}
      </div>
    </Container>
  );
}

interface RowProps {
  item: CartItem;
  pricePerDay: number;
  minDate: string;
  maxDate?: string;
  /** item.months clamped to monthOptions */
  months: number;
  monthOptions: number[];
  maxRentalDays: number;
  errors: { buggy?: string; startDate?: string; months?: string };
}

function CartRow({ item, pricePerDay, minDate, maxDate, months, monthOptions, maxRentalDays, errors }: RowProps) {
  const { updateItem, remove } = useCart();
  const startErrorId = useId();
  const monthsErrorId = useId();

  return (
    <li className={s.card}>
      <div className={s.thumb}>
        <BuggyFrame src={item.image} alt={item.name} />
      </div>
      <div className={s.body}>
        <div className={s.cardHead}>
          <h2>
            <Link to={`/buggy/${item.buggyId}`}>{item.name}</Link> <span className={s.brand}>{item.brand}</span>
          </h2>
          <button
            type="button"
            className={s.remove}
            onClick={() => remove(item.buggyId)}
            aria-label={`${item.name} verwijderen uit winkelwagen`}
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" aria-hidden="true">
              <path d="M4 4l16 16M20 4L4 20" />
            </svg>
          </button>
        </div>
        <p className={s.price}>Prijs: <span>{formatEuros(monthlyPrice(pricePerDay))}/maand</span></p>
        <ErrorText className={s.error}>{errors.buggy}</ErrorText>

        <dl className={s.meta}>
          <div>
            <dt>Gewenste ophaaldatum:</dt>
            <dd>
              <StartDateField
                label={`Gewenste ophaaldatum ${item.name}`}
                minDate={minDate}
                maxDate={maxDate}
                value={item.startDate}
                rangeEnd={addMonths(item.startDate, months)}
                invalid={!!errors.startDate}
                describedBy={errors.startDate ? startErrorId : undefined}
                onChange={(startDate) => {
                  // A new start date can change how many months fit in "Max huurtermijn"
                  const options = rentalMonthOptions(item.maxRentalMonths, startDate, maxRentalDays);
                  updateItem(item.buggyId, { startDate, months: clampMonths(item.months, options) || item.months });
                }}
              />
            </dd>
          </div>
          <div>
            <dt>Huurperiode:</dt>
            <dd>
              <select
                aria-label={`Huurperiode ${item.name}`}
                value={months}
                aria-invalid={errors.months ? true : undefined}
                aria-describedby={errors.months ? monthsErrorId : undefined}
                onChange={(e) => updateItem(item.buggyId, { months: Number(e.target.value) })}
              >
                {monthOptions.map((n) => (
                  <option key={n} value={n}>{formatMonths(n)}</option>
                ))}
              </select>
            </dd>
          </div>
        </dl>
        <ErrorText className={s.error} id={startErrorId}>{errors.startDate}</ErrorText>
        <ErrorText className={s.error} id={monthsErrorId}>{errors.months}</ErrorText>
      </div>
    </li>
  );
}

interface DateFieldProps {
  label: string;
  value: string;
  minDate: string;
  maxDate?: string;
  rangeEnd?: string;
  invalid: boolean;
  /** id of the error line, while there is one */
  describedBy?: string;
  onChange: (iso: string) => void;
}

/**
 * Start date in a cart row. With a mouse: a button that opens the same Calendar as the
 * product page. On touch screens: the native date input, which phones show anyway.
 */
function StartDateField({ label, value, minDate, maxDate, rangeEnd, invalid, describedBy, onChange }: DateFieldProps) {
  const finePointer = useMediaQuery("(hover: hover) and (pointer: fine)");
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);

  useDismiss(wrapRef, () => {
    setOpen(false);
    buttonRef.current?.focus();
  }, open);

  if (!finePointer) {
    return (
      <span className={s.dateField}>
        <input
          type="date"
          className={s.dateInput}
          aria-label={label}
          min={minDate}
          max={maxDate}
          value={value}
          aria-invalid={invalid || undefined}
          aria-describedby={describedBy}
          onChange={(e) => e.target.value && onChange(e.target.value)}
        />
        <CalendarIcon className={s.dateIcon} />
      </span>
    );
  }

  return (
    <div className={s.dateField} ref={wrapRef}>
      <button
        ref={buttonRef}
        type="button"
        className={s.dateButton}
        aria-label={`${label}: ${formatDateNl(value)}`}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-invalid={invalid || undefined}
        aria-describedby={describedBy}
        onClick={() => setOpen((o) => !o)}
      >
        {formatDateNl(value)}
        <CalendarIcon className={s.dateIcon} />
      </button>
      {open && (
        <div className={s.datePopover} role="dialog" aria-label={label}>
          <Calendar
            label={label}
            value={value}
            minDate={minDate}
            maxDate={maxDate}
            rangeEnd={rangeEnd}
            onChange={(iso) => {
              onChange(iso);
              setOpen(false);
              buttonRef.current?.focus();
            }}
          />
        </div>
      )}
    </div>
  );
}
