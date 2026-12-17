import { describe, expect, it } from "vitest";
import type { Buggy } from "@/api/types";
import { buggySheet } from "./buggyExport";
import { toExcel } from "./excel";

const buggy: Buggy = {
  id: 1, code: "PLBUG001", intakeId: "", name: "=1+1", type: "plooibuggy", categories: ["plooibuggy", "duo_tandem"], brand: "Bébé Confort", model: "Prima",
  color: "blauw", seatType: null, status: "uitgeleend", zone: "1A", maxWeightKg: 15, maxRentalMonths: 12,
  compatibleWith: [2, 99], pricePerDay: 1.5, description: "", images: ["/api/uploads/a.jpg"],
  needsRepair: true, needsCleaning: false, repairDone: false, cleaningDone: true,
  scrappedAt: null, scrapReason: null, statusBeforeScrap: null, createdAt: "2026-12-01T12:00:00.000Z",
};
const categories = [{ id: 1, name: "Klassieke plooibuggy", key: "plooibuggy", buggyCount: 1 }];
const other: Buggy = { ...buggy, id: 2, code: "ONTHU001", compatibleWith: [1], images: [] };

/** The first buggy's cell values by header. */
function firstRow(buggies: Buggy[]): Record<string, unknown> {
  const [headers, row] = buggySheet(buggies, "https://arlette.test", categories).rows;
  const value = (cell: unknown) => (cell && typeof cell === "object" && "value" in cell ? cell.value : cell);
  return Object.fromEntries(headers.map((h, i) => [value(h), value(row[i])]));
}

describe("buggySheet", () => {
  it("writes labels, numbers, dates and codes", () => {
    expect(firstRow([buggy, other])).toMatchObject({
      Code: "PLBUG001", Type: "Plooibuggy", "Type buggy": "Klassieke plooibuggy, duo_tandem", Kleur: "Blauw", Status: "Uitgeleend", "Prijs per dag": 1.5,
      "Max gewicht (kg)": 15, "Past met": "ONTHU001, #99", Herstelling: "Nog te doen", Reiniging: "Klaar",
      "Toegevoegd op": new Date("2026-12-01"), "Foto’s": "https://arlette.test/api/uploads/a.jpg",
    });
  });

  it("leaves missing values empty", () => {
    expect(firstRow([{ ...buggy, pricePerDay: undefined }])).toMatchObject({
      "Intake ID": null, "Type zitje": null, "Prijs per dag": null, Beschrijving: null, "Afgeschreven op": null,
    });
  });

  it("keeps text that looks like a formula as text", () => {
    expect(buggySheet([buggy], "https://arlette.test", categories).rows[1][2]).toEqual({ value: "=1+1", type: String });
  });

  it("has one row per buggy under the header", () => {
    expect(buggySheet([buggy, other], "https://arlette.test", categories).rows).toHaveLength(3);
  });
});

it("toExcel makes a zip (.xlsx) file", async () => {
  const bytes = new Uint8Array(await (await toExcel([buggySheet([buggy], "https://arlette.test", categories)])).arrayBuffer());
  expect(String.fromCharCode(bytes[0], bytes[1])).toBe("PK");
});
