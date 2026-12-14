import { useState } from "react";
import { toIsoDate, todayIso } from "@/lib/format";
import { dayState } from "./days";
import s from "./style.module.css";

interface Props {
  /** Selected start date (YYYY-MM-DD), "" for none. */
  value: string;
  onChange: (iso: string) => void;
  /** Earliest pickable day (today + bufferDays). */
  minDate: string;
  /** Latest pickable day (today + maxBufferDays); none = no limit. */
  maxDate?: string;
  /** Optional end of the rental, shaded after the selected day. */
  rangeEnd?: string;
  label?: string;
}

const WEEKDAYS = ["Ma.", "Di.", "Wo.", "Do.", "Vr.", "Za.", "Zo."];
const MONTHS = ["Jan.", "Feb.", "Mrt.", "Apr.", "Mei", "Jun.", "Jul.", "Aug.", "Sep.", "Okt.", "Nov.", "Dec."];

const monthOf = (iso: string) => {
  const [y, m] = iso.split("-").map(Number);
  return { year: y, month: m - 1 };
};

/** Six Monday-first weeks around a month, as local dates. */
function monthGrid(year: number, month: number): Date[] {
  const first = new Date(year, month, 1);
  const offset = (first.getDay() + 6) % 7; // Monday = 0
  return Array.from({ length: 42 }, (_, i) => new Date(year, month, 1 - offset + i));
}

/**
 * "Huurperiode" month calendar. Days before minDate can't be picked; the days from
 * today up to minDate are struck through as the buffer ("wachttijd") set in the admin panel.
 * The chosen pickup day gets a dot, the rental period up to rangeEnd a highlighted band.
 */
export default function Calendar({ value, onChange, minDate, maxDate, rangeEnd, label = "Huurperiode" }: Props) {
  const today = todayIso();
  const [view, setView] = useState(() => monthOf(value || minDate));
  const firstMonth = monthOf(today);
  const atFirstMonth = view.year === firstMonth.year && view.month === firstMonth.month;
  const lastMonth = maxDate ? monthOf(maxDate) : null;
  const atLastMonth = !!lastMonth && view.year === lastMonth.year && view.month === lastMonth.month;

  function shift(delta: number) {
    setView(({ year, month }) => {
      const d = new Date(year, month + delta, 1);
      return { year: d.getFullYear(), month: d.getMonth() };
    });
  }

  return (
    <div className={s.calendar} role="group" aria-label={label}>
      <div className={s.head}>
        <button type="button" className={s.nav} onClick={() => shift(-1)} disabled={atFirstMonth} aria-label="Vorige maand">
          <svg className={s.chevron} viewBox="0 0 24 24" aria-hidden="true">
            <path d="M15 5l-7 7 7 7" />
          </svg>
        </button>
        <span className={s.month} aria-live="polite">
          {MONTHS[view.month]} {view.year}
        </span>
        <button type="button" className={s.nav} onClick={() => shift(1)} disabled={atLastMonth} aria-label="Volgende maand">
          <svg className={s.chevron} viewBox="0 0 24 24" aria-hidden="true">
            <path d="M9 5l7 7-7 7" />
          </svg>
        </button>
      </div>

      <div className={s.grid}>
        {WEEKDAYS.map((day) => (
          <span key={day} className={s.weekday} aria-hidden="true">
            {day}
          </span>
        ))}
        {monthGrid(view.year, view.month).map((date) => {
          const iso = toIsoDate(date);
          const outside = date.getMonth() !== view.month;
          const day = dayState(iso, { today, minDate, maxDate, value, rangeEnd });
          const classes = [
            s.day,
            (outside || day.disabled) && s.outside,
            day.buffer && s.buffer,
            day.inRange && s.range,
            day.rangeStart && s.rangeStart,
            day.selected && s.selected,
          ].filter(Boolean).join(" ");

          return (
            <button
              key={iso}
              type="button"
              className={classes}
              disabled={day.disabled}
              aria-pressed={day.selected}
              aria-label={date.toLocaleDateString("nl-BE", { weekday: "long", day: "numeric", month: "long", year: "numeric" })
                + (day.buffer ? " (buffertijd)" : "")}
              onClick={() => onChange(iso)}
            >
              <span className={s.num}>{date.getDate()}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
