import { describe, expect, it } from "vitest";
import type { Buggy, Feature } from "@/api/types";
import { buildSuggestions, exactBuggy, matchesBuggyText } from "./search";

const buggy = (over: Partial<Buggy>): Buggy => ({
  id: 1, code: "PLBUG001", intakeId: "", name: "Belino Prima", type: "plooibuggy",
  brand: "Belino", model: "", color: null, seatType: null, status: "beschikbaar",
  zone: "1A", maxWeightKg: 15, maxRentalMonths: 12, features: [], compatibleWith: [],
  pricePerDay: 100, description: "", images: [], isNew: false, needsRepair: false, needsCleaning: false,
  repairDone: false, cleaningDone: false, scrappedAt: null, scrapReason: null, statusBeforeScrap: null, createdAt: "", ...over,
});
const buggies = [buggy({}), buggy({ id: 12, code: "ONJOO002", intakeId: "IN-77", name: "Joolz Day", brand: "Joolz", zone: "2B" })];
const features: Feature[] = [{ id: 3, label: "Opvouwbaar", info: "", categoryId: 1, category: "x", buggyCount: 1 }];

describe("exactBuggy", () => {
  it("finds by id, #id, code and intake id", () => {
    expect(exactBuggy(buggies, "12")?.id).toBe(12);
    expect(exactBuggy(buggies, "#12")?.id).toBe(12);
    expect(exactBuggy(buggies, "plbug001")?.id).toBe(1);
    expect(exactBuggy(buggies, "in-77")?.id).toBe(12);
    expect(exactBuggy(buggies, "joolz")).toBeUndefined();
  });
});

describe("buildSuggestions", () => {
  it("is empty for an empty query", () => {
    expect(buildSuggestions("  ", buggies, features)).toEqual([]);
  });

  it("puts the exact id match first and ends with a plain search", () => {
    const s = buildSuggestions("12", buggies, features);
    expect(s[0]).toMatchObject({ kind: "buggy", to: "/buggy/12", hint: "ID 12" });
    expect(s.at(-1)?.kind).toBe("search");
  });

  it("suggests brands, features, zones and colours", () => {
    expect(buildSuggestions("jool", buggies, features).map((s) => s.kind)).toContain("brand");
    expect(buildSuggestions("opvou", buggies, features)[0]).toMatchObject({ kind: "feature", to: "/catalogus?features=3" });
    expect(buildSuggestions("2b", buggies, features)[0]).toMatchObject({ kind: "zone", to: "/catalogus?zone=2B" });
    expect(buildSuggestions("blau", buggies, features)[0]).toMatchObject({ kind: "color" });
  });
});

describe("matchesBuggyText", () => {
  it("matches every word in name, brand, model, code or intake id", () => {
    expect(matchesBuggyText(buggies[1], "joolz")).toBe(true);
    expect(matchesBuggyText(buggies[1], "in-77")).toBe(true);
    expect(matchesBuggyText(buggies[1], "day onjoo")).toBe(true);
    expect(matchesBuggyText(buggies[1], "belino")).toBe(false);
  });
  it("ignores accents and treats an empty query as a match", () => {
    expect(matchesBuggyText(buggy({ name: "Bébé Confort" }), "bebe")).toBe(true);
    expect(matchesBuggyText(buggies[0], "  ")).toBe(true);
  });
});
