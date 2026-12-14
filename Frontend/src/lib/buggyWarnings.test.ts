import { describe, expect, it } from "vitest";
import type { Buggy } from "@/api/types";
import { activeBuggies, minimumPriceCheckDue, missingInfo } from "./buggyWarnings";

const buggy = (over: Partial<Buggy> = {}) =>
  ({ images: ["/a.jpg"], seatType: "omkeerbaar", model: "X", description: "Y", status: "beschikbaar", ...over }) as Buggy;

describe("buggy warnings", () => {
  it("lists missing fiche fields", () => {
    expect(missingInfo(buggy())).toEqual([]);
    expect(missingInfo(buggy({ images: [], seatType: null, description: "" })))
      .toEqual(["foto", "zitrichting", "omschrijving"]);
  });

  it("skips scrapped buggies", () => {
    expect(activeBuggies([buggy(), buggy({ status: "afgeschreven" })])).toHaveLength(1);
  });

  it("asks for the minimum price check yearly", () => {
    const today = new Date("2026-12-11T12:00:00Z");
    expect(minimumPriceCheckDue(null, today)).toBe(true);
    expect(minimumPriceCheckDue("2026-01-01", today)).toBe(false);
    expect(minimumPriceCheckDue("2025-12-01", today)).toBe(true);
  });
});
