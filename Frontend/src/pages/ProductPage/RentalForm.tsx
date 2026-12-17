import { useId, useState, type SyntheticEvent } from "react";
import { Link } from "react-router-dom";
import Calendar from "@/components/Calendar";
import ErrorText from "@/components/ErrorText";
import { addMonths, formatDateNl } from "@/lib/format";
import { formatMonths } from "@/lib/rental";
import type { RentalForm } from "./useRentalForm";
import s from "./style.module.css";

/** "Huurperiode": duration, pickup calendar, buffer notice and the two add buttons. */
export function PeriodPanel({
  form,
  bufferDays,
}: {
  form: RentalForm;
  bufferDays: number;
}) {
  const headingId = useId();
  const monthsId = useId();
  const monthsErrorId = useId();
  const pickupId = useId();
  const [calendarOpen, setCalendarOpen] = useState(false);
  const { startDate, months, monthOptions, minDate, maxDate, errors, added } =
    form;
  const endDate = startDate ? addMonths(startDate, months) : "";

  function handleSubmit(e: SyntheticEvent<HTMLFormElement>) {
    e.preventDefault();
    form.addToCart(true);
  }

  return (
    <form className={s.period} onSubmit={handleSubmit} noValidate>
      <h3 id={headingId}>Huurperiode</h3>

      <div className={s.months}>
        <select
          id={monthsId}
          aria-labelledby={headingId}
          value={months}
          aria-invalid={!!errors.months || undefined}
          aria-describedby={errors.months ? monthsErrorId : undefined}
          onChange={(e) => form.setMonths(Number(e.target.value))}
        >
          {monthOptions.map((n) => (
            <option key={n} value={n}>
              {formatMonths(n)}
            </option>
          ))}
        </select>
      </div>
      <ErrorText className={s.formError} id={monthsErrorId}>
        {errors.months}
      </ErrorText>

      <div className={s.pickup}>
        <label htmlFor={pickupId}>Ophaaldatum</label>
        <button
          id={pickupId}
          type="button"
          className={s.dateField}
          aria-expanded={calendarOpen}
          onClick={() => setCalendarOpen((open) => !open)}
        >
          <span>{startDate ? formatDateNl(startDate) : "Kies een datum"}</span>
          <svg
            className={s.dateIcon}
            viewBox="0 0 24 24"
            aria-hidden="true"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <rect x="3" y="4" width="18" height="18" rx="2" />
            <path d="M16 2v4M8 2v4M3 10h18" />
          </svg>
        </button>
        {calendarOpen && (
          <div className={s.calendarPopup}>
            <Calendar
              value={startDate}
              onChange={(iso) => {
                form.setStartDate(iso);
                setCalendarOpen(false);
              }}
              minDate={minDate}
              maxDate={maxDate}
              rangeEnd={endDate}
            />
          </div>
        )}
      </div>
      <ErrorText className={s.formError}>{errors.startDate}</ErrorText>

      <p className={s.notice} role="note">
        <strong>Opgelet:</strong> Je kunt alleen een startdatum kiezen die{" "}
        {bufferDays} {bufferDays === 1 ? "dag" : "dagen"} vanaf vandaag ligt.
        Deze marge zorgt ervoor dat alles soepel verloopt.
      </p>

      <div className={s.actions}>
        {/* Primary: add and keep browsing. Secondary: straight to the cart. */}
        <button
          className={`btn ${s.action}`}
          type="button"
          onClick={() => form.addToCart(false)}
        >
          {form.inCart ? "Bijwerken in mijn lijst" : "Toevoegen aan mijn lijst"}
        </button>
        <button className={`btn btnOutline ${s.action}`} type="submit">
          Reserveer Nu
        </button>
      </div>
      {/* Live region stays in the DOM so the message is announced when it appears */}
      <div className={s.addedRegion} role="status">
        {added && (
          <p className={s.added}>
            Toegevoegd aan je winkelwagen.{" "}
            <Link to="/winkelwagen">Bekijk winkelwagen</Link>
          </p>
        )}
      </div>
    </form>
  );
}
