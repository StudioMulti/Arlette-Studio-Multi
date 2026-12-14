/** What one calendar day looks like. All dates are YYYY-MM-DD. */
export interface DayState {
  /** Can't be picked: before minDate or after maxDate. */
  disabled: boolean;
  /** From today up to (not incl.) minDate: struck through. */
  buffer: boolean;
  /** The chosen pickup date: the dot. */
  selected: boolean;
  /** Inside the rental period (selected day up to and incl. rangeEnd). */
  inRange: boolean;
  /** Selected day with a period after it: the band starts with a round cap. */
  rangeStart: boolean;
  /** Last day of the period: a dot, and the band ends with a round cap. */
  rangeEnd: boolean;
}

interface Opts {
  today: string;
  minDate: string;
  maxDate?: string;
  value: string;
  rangeEnd?: string;
}

export function dayState(iso: string, { today, minDate, maxDate, value, rangeEnd }: Opts): DayState {
  const selected = !!value && iso === value;
  const hasRange = !!value && !!rangeEnd && rangeEnd > value;
  return {
    disabled: iso < minDate || (!!maxDate && iso > maxDate),
    buffer: iso >= today && iso < minDate,
    selected,
    inRange: hasRange && iso >= value && iso <= rangeEnd!,
    rangeStart: selected && hasRange,
    rangeEnd: hasRange && iso === rangeEnd,
  };
}

/** The Monday-first weeks a month touches, as local dates: the month plus the days that complete its first and last week. */
export function monthGrid(year: number, month: number): Date[] {
  const offset = (new Date(year, month, 1).getDay() + 6) % 7; // Monday = 0
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const length = Math.ceil((offset + daysInMonth) / 7) * 7;
  return Array.from({ length }, (_, i) => new Date(year, month, 1 - offset + i));
}
