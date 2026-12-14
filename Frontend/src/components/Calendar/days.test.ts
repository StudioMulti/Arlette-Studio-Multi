import { describe, expect, it } from "vitest";
import { dayState, monthGrid } from "./days";

const opts = { today: "2026-01-01", minDate: "2026-01-16", maxDate: "2026-06-30", value: "2026-01-16", rangeEnd: "2026-02-16" };

describe("calendar dayState", () => {
  it("strikes the buffer days from today up to minDate", () => {
    expect(dayState("2026-01-01", opts).buffer).toBe(true);
    expect(dayState("2026-01-15", opts)).toMatchObject({ buffer: true, disabled: true });
    expect(dayState("2026-01-16", opts).buffer).toBe(false);
    expect(dayState("2025-12-31", opts)).toMatchObject({ buffer: false, disabled: true });
  });

  it("marks the pickup day as the start of the rental period", () => {
    expect(dayState("2026-01-16", opts)).toMatchObject({ selected: true, inRange: true, rangeStart: true });
  });

  it("highlights up to and including rangeEnd, following the duration", () => {
    expect(dayState("2026-02-16", opts).inRange).toBe(true);
    expect(dayState("2026-02-17", opts).inRange).toBe(false);
    const longer = { ...opts, rangeEnd: "2026-04-16" };
    expect(dayState("2026-03-20", longer).inRange).toBe(true);
  });

  it("has no period without a pickup day", () => {
    expect(dayState("2026-01-20", { ...opts, value: "" })).toMatchObject({ inRange: false, selected: false });
  });

  it("disables days after maxDate", () => {
    expect(dayState("2026-07-01", opts).disabled).toBe(true);
  });
});

describe("calendar monthGrid", () => {
  const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

  it("holds only the weeks the month touches", () => {
    // December 2026: Tue 1st to Thu 31st, five weeks
    const dec = monthGrid(2026, 11);
    expect(dec).toHaveLength(35);
    expect(iso(dec[0])).toBe("2026-11-30");
    expect(iso(dec.at(-1)!)).toBe("2027-01-03");
    // February 2027 starts on a Monday and has 28 days: exactly four weeks
    expect(monthGrid(2027, 1)).toHaveLength(28);
    // August 2026: Sat 1st to Mon 31st, six weeks
    expect(monthGrid(2026, 7)).toHaveLength(42);
  });
});
