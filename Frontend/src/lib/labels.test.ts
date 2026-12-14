import { describe, expect, it } from "vitest";
import type { BuggyStatus, RentalStatus } from "@/api/types";
import { buggySpecs, formatRentalMonths, formatWeight, MANUAL_STATUSES, publicStatusLabels, typeLabel, rentalStatusLabels, statusChipClass, statusLabels } from "./labels";

const ALL_STATUSES: BuggyStatus[] = [
  "beschikbaar",
  "gereserveerd",
  "uitgeleend",
  "te_inspecteren",
  "te_herstellen",
  "in_reparatie",
  "af_te_schrijven",
  "afgeschreven",
  "intake",
];
const ALL_RENTAL_STATUSES: RentalStatus[] = ["gereserveerd", "klaar", "opgehaald", "terug", "afgerond", "geannuleerd"];

describe("labels", () => {
  it("covers every BuggyStatus", () => {
    expect(Object.keys(statusLabels).sort()).toEqual([...ALL_STATUSES].sort());
    expect(Object.keys(statusChipClass).sort()).toEqual([...ALL_STATUSES].sort());
  });

  it("covers every RentalStatus", () => {
    expect(Object.keys(rentalStatusLabels).sort()).toEqual([...ALL_RENTAL_STATUSES].sort());
  });

  it("only the repair statuses are set by hand", () => {
    expect(MANUAL_STATUSES).toEqual(["beschikbaar", "te_herstellen", "in_reparatie"]);
  });

  it("shows both repair statuses as 'In herstel' publicly", () => {
    expect(publicStatusLabels.te_herstellen).toBe("In herstel");
    expect(publicStatusLabels.in_reparatie).toBe("In herstel");
    expect(publicStatusLabels.uitgeleend).toBe(statusLabels.uitgeleend);
  });

  it("formats weight", () => {
    expect(formatWeight(15)).toBe("15 kg (± 3 jaar)");
    expect(formatWeight(18)).toBe("18 kg");
  });

  it("formats rental months", () => {
    expect(formatRentalMonths(12)).toBe("Tot 12 maanden");
    expect(formatRentalMonths(1)).toBe("Tot 1 maand");
    expect(formatRentalMonths(6)).toBe("Tot 6 maanden");
  });
});

describe("typeLabel", () => {
  it("uses the Dutch label for a default type", () => {
    expect(typeLabel("plooibuggy")).toBe("Plooibuggy");
  });
  it("capitalises an admin-added type instead of returning undefined", () => {
    expect(typeLabel("duobuggy")).toBe("Duobuggy");
    expect(typeLabel("")).toBe("");
  });
});

describe("buggySpecs", () => {
  const full = {
    type: "onderstel", brand: "Bugaboo", model: "Fox 5", color: "grijs", seatType: "omkeerbaar",
    maxWeightKg: 22, maxRentalMonths: 6,
  } as const;

  it("lists every filled-in spec", () => {
    expect(buggySpecs(full)).toEqual([
      ["Merk", "Bugaboo"],
      ["Model", "Fox 5"],
      ["Type", "Onderstel"],
      ["Kleur", "Grijs"],
      ["Zitje", "Zitje kan beide kanten op (omkeerbare zitting)"],
      ["Max gewicht", "22 kg (± 4 jaar)"],
      ["Max huurtermijn", "Tot 6 maanden"],
    ]);
  });

  it("shows the bookable maximum when given", () => {
    expect(buggySpecs(full, 3).at(-1)).toEqual(["Max huurtermijn", "Tot 3 maanden"]);
  });

  it("leaves out empty specs", () => {
    const labels = buggySpecs({ ...full, model: "", color: null, seatType: null, maxWeightKg: 0 }).map(([label]) => label);
    expect(labels).toEqual(["Merk", "Type", "Max huurtermijn"]);
  });
});
