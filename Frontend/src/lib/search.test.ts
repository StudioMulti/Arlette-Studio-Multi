import { describe, expect, it } from "vitest";
import type { Buggy } from "@/api/types";
import { buildSuggestions, exactBuggy, matchesBuggyText } from "./search";

const buggy = (over: Partial<Buggy>): Buggy => ({
  id: 1, code: "PLBUG001", intakeId: "", name: "Belino Prima", type: "plooibuggy", categories: [],
  brand: "Belino", model: "", color: null, seatType: null, status: "beschikbaar",
  zone: "1A", maxWeightKg: 15, maxRentalMonths: 12, compatibleWith: [],
  pricePerDay: 100, description: "", images: [], needsRepair: false, needsCleaning: false,
  repairDone: false, cleaningDone: false, scrappedAt: null, scrapReason: null, statusBeforeScrap: null, createdAt: "", ...over,
});
const buggies = [buggy({}), buggy({ id: 12, code: "ONJOO002", intakeId: "IN-77", name: "Joolz Day", brand: "Joolz", zone: "2B" })];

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
    expect(buildSuggestions("  ", buggies)).toEqual([]);
  });

  it("puts the exact id match first and ends with a plain search", () => {
    const s = buildSuggestions("12", buggies);
    expect(s[0]).toMatchObject({ kind: "buggy", to: "/buggy/12", hint: "ID 12" });
    expect(s.at(-1)?.kind).toBe("search");
  });

  it("suggests brands, zones and colours", () => {
    expect(buildSuggestions("jool", buggies).map((s) => s.kind)).toContain("brand");
    expect(buildSuggestions("2b", buggies)[0]).toMatchObject({ kind: "zone", to: "/catalogus?zone=2B" });
    expect(buildSuggestions("blau", buggies)[0]).toMatchObject({ kind: "color" });
  });
});

describe("onderdeel suggestions", () => {
  it("come from the types the buggies have, also ones an admin added", () => {
    const own = [buggy({}), buggy({ id: 2, type: "Voetenzak" })];
    expect(buildSuggestions("voetenz", own)[0]).toMatchObject({ kind: "type", label: "Voetenzak", to: "/catalogus?onderdeel=Voetenzak" });
    expect(buildSuggestions("complete", own)[0]).toMatchObject({ kind: "type", to: "/catalogus?onderdeel=plooibuggy" });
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
