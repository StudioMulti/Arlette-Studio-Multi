import { describe, expect, it } from "vitest";
import type { BuggyFilters } from "@/api/buggies";
import type { Buggy, BuggyStatus } from "@/api/types";
import { publicStatusLabels, statusLabels } from "./labels";
import { countActiveFilters, encodeFilters, failedListFilters, matchesListFilters, parseFilters } from "./filters";

describe("filters codec", () => {
  it("round-trips a full filter set", () => {
    const filters: BuggyFilters = {
      q: "Belino",
      status: ["beschikbaar", "in_reparatie"],
      zone: "1A",
    };
    const parsed = parseFilters(encodeFilters(filters));
    expect(parsed).toEqual({
      q: "Belino",
      status: ["beschikbaar", "in_reparatie"],
      zone: "1A",
    });
  });

  it("keeps the byb flag (filters set up with the wizard)", () => {
    const params = encodeFilters({ types: ["duo_tandem"], byb: true });
    expect(params.has("byb")).toBe(true);
    expect(parseFilters(params)).toEqual({ types: ["duo_tandem"], byb: true });
    expect(parseFilters(new URLSearchParams("type=duo_tandem")).byb).toBeUndefined();
  });

  it("omits defaults so empty state yields an empty URL", () => {
    const params = encodeFilters({});
    expect(params.toString()).toBe("");
    expect(parseFilters(new URLSearchParams())).toEqual({});
  });

  it("drops invalid enum values instead of passing them on", () => {
    const params = new URLSearchParams("status=hack&q=  x  ");
    expect(parseFilters(params)).toEqual({ q: "x" });
  });

  it("ignores the removed includeLent param", () => {
    expect(parseFilters(new URLSearchParams("includeLent=true"))).toEqual({});
  });

  it("parses repeatable status params", () => {
    const params = new URLSearchParams();
    params.append("status", "uitgeleend");
    params.append("status", "te_herstellen");
    expect(parseFilters(params).status).toEqual(["uitgeleend", "te_herstellen"]);
  });

  it("keeps every buggy status, also the werkplaats ones", () => {
    const status = Object.keys(statusLabels) as BuggyStatus[];
    expect(parseFilters(encodeFilters({ status })).status).toEqual(status);
  });
});

describe("countActiveFilters", () => {
  it("counts \"In herstel\" as one option when given the public labels", () => {
    const filters: BuggyFilters = { status: ["te_herstellen", "in_reparatie", "beschikbaar"] };
    expect(countActiveFilters(filters)).toBe(3);
    expect(countActiveFilters(filters, publicStatusLabels)).toBe(2);
    expect(countActiveFilters(filters, statusLabels)).toBe(3);
  });
  it("counts panel filters but not the search text", () => {
    expect(countActiveFilters({ q: "belino" })).toBe(0);
    expect(
      countActiveFilters({ status: ["beschikbaar", "uitgeleend"], zone: "1A" }),
    ).toBe(3);
  });
});

describe("browser-side list filters", () => {
  it("round-trips and drops unknown option ids", () => {
    const params = encodeFilters({ brands: ["Joolz"], colors: ["groen"], parts: ["zitje"], ages: ["0-8m"] });
    params.append("kinderen", "9");
    params.append("kleur", "paars");
    expect(parseFilters(params)).toEqual({ brands: ["Joolz"], colors: ["groen"], parts: ["zitje"], ages: ["0-8m"] });
  });

  it("ORs within a section and ANDs across sections", () => {
    const buggy = { brand: "Joolz", color: "groen", type: "onderstel", categories: [] as string[], maxWeightKg: 22 } as Buggy;
    expect(matchesListFilters(buggy, { brands: ["Joolz", "Thule"] })).toBe(true);
    expect(matchesListFilters(buggy, { brands: ["Joolz"], parts: ["zitje"] })).toBe(false);
    expect(matchesListFilters(buggy, { parts: ["zitje", "onderstel"], ages: ["8-18m"] })).toBe(true);
    expect(matchesListFilters(buggy, { colors: ["blauw"] })).toBe(false);
    expect(countActiveFilters({ brands: ["Joolz", "Thule"], colors: ["groen"] })).toBe(3);
  });
});

describe("colour filter", () => {
  it("'geen' matches buggies without a colour", () => {
    const none = { color: null } as Buggy;
    const green = { color: "groen" } as Buggy;
    expect(parseFilters(new URLSearchParams("kleur=geen")).colors).toEqual(["geen"]);
    expect(matchesListFilters(none, { colors: ["geen"] })).toBe(true);
    expect(matchesListFilters(green, { colors: ["geen"] })).toBe(false);
    expect(matchesListFilters(green, { colors: ["geen", "groen"] })).toBe(true);
  });
});

describe("type buggy and aantal kinderen", () => {
  const withKeys = (...categories: string[]) => ({ type: "onderstel", categories }) as unknown as Buggy;

  it("matches any of the buggy's categories, also ones an admin added", () => {
    const buggy = withKeys("zitje_onderstel", "drieling");
    expect(matchesListFilters(buggy, { types: ["drieling", "duo_tandem"] })).toBe(true);
    expect(matchesListFilters(buggy, { types: ["plooibuggy"] })).toBe(false);
    expect(matchesListFilters(withKeys(), { types: ["plooibuggy"] })).toBe(false);
    expect(parseFilters(new URLSearchParams("type=drieling")).types).toEqual(["drieling"]);
  });

  it("counts a duo for 2 children, and a buggy that is both for either", () => {
    const fits = (buggy: Buggy) => ["1", "2"].filter((n) => matchesListFilters(buggy, { children: [n] }));
    expect(fits(withKeys())).toEqual(["1"]);
    expect(fits(withKeys("plooibuggy"))).toEqual(["1"]);
    expect(fits(withKeys("duo_tandem"))).toEqual(["2"]);
    expect(fits(withKeys("duobuggy_xl"))).toEqual(["2"]);
    expect(fits(withKeys("zitje_onderstel", "duo_zitjes"))).toEqual(["1", "2"]);
  });
});

describe("failedListFilters", () => {
  const buggy = { brand: "Joolz", color: "grijs", type: "plooibuggy", categories: ["plooibuggy"], maxWeightKg: 22 } as Buggy;

  it("counts the set sections the buggy misses", () => {
    expect(failedListFilters(buggy, {})).toBe(0);
    expect(failedListFilters(buggy, { types: ["plooibuggy"], ages: ["8-18m"] })).toBe(0);
    expect(failedListFilters(buggy, { types: ["duo_tandem"], ages: ["8-18m"] })).toBe(1);
    expect(failedListFilters(buggy, { types: ["duo_tandem"], ages: ["0-8m"], brands: ["Thule"] })).toBe(3);
  });
});
