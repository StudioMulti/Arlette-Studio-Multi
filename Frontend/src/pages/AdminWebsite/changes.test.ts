import { describe, expect, it } from "vitest";
import type { Settings, Theme } from "@/api/types";
import { websiteChanges } from "./changes";

const settings: Settings = { bufferDays: 2, maxBufferDays: 112, maxRentalDays: 365, minimumPrice: 0.5, arletteEmail: "" };
const theme: Theme = {
  background1: "#f4efd7", background2: "#2f3130", textOnBackground1: "#2f3130", textOnBackground2: "#f4efd7",
  textOnButton: "#f4efd7", accent1: "#e6496f", accent2: "#95cbbd",
};

describe("websiteChanges", () => {
  it("is empty while loading and when the form matches what is stored", () => {
    expect(websiteChanges(null, null, null, null)).toEqual([]);
    expect(websiteChanges({ ...settings }, settings, { ...theme }, theme)).toEqual([]);
    // A field the backend left out equals an emptied one
    expect(websiteChanges(settings, { ...settings, arletteEmail: undefined }, theme, theme)).toEqual([]);
  });

  it("names each changed field under its section", () => {
    expect(
      websiteChanges({ ...settings, minimumPrice: 1, bufferDays: NaN }, settings, { ...theme, accent1: "#000000" }, theme),
    ).toEqual(["Instellingen: Minimum buffer (dagen), Minimumprijs per dag (€)", "Kleuren: Knoppen en accenten"]);
  });
});
