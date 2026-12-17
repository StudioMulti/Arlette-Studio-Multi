import { assetUrl } from "@/api/client";
import type { Buggy, BuggyCategory } from "@/api/types";
import { euros, localDay, sheet, text, type Column, type ExcelSheet } from "./excel";
import { colorLabels, seatTypeLabels, statusLabels, typeLabel } from "./labels";

const todo = (needed: boolean, done: boolean): string => (needed ? "Nog te doen" : done ? "Klaar" : "");

/**
 * Every buggy with its own information; nothing about rentals or families.
 * `origin`: this site, to make the photo links absolute (they only open when logged in).
 */
export function buggySheet(buggies: Buggy[], origin: string, categories: BuggyCategory[]): ExcelSheet {
  const codes = new Map(buggies.map((b) => [b.id, b.code]));
  const categoryNames = new Map(categories.map((c) => [c.key, c.name]));
  const columns: Column<Buggy>[] = [
    { header: "Code", width: 12, value: (b) => text(b.code) },
    { header: "Intake ID", width: 12, value: (b) => text(b.intakeId) },
    { header: "Naam", width: 24, value: (b) => text(b.name) },
    { header: "Type", width: 14, value: (b) => text(typeLabel(b.type)) },
    { header: "Type buggy", width: 32, value: (b) => text(b.categories.map((key) => categoryNames.get(key) ?? key).join(", ")) },
    { header: "Merk", width: 16, value: (b) => text(b.brand) },
    { header: "Model", width: 20, value: (b) => text(b.model) },
    { header: "Kleur", width: 10, value: (b) => text(b.color && colorLabels[b.color]) },
    { header: "Type zitje", width: 28, value: (b) => text(b.seatType && seatTypeLabels[b.seatType]) },
    { header: "Status", width: 16, value: (b) => text(statusLabels[b.status]) },
    { header: "Locatie", width: 10, value: (b) => text(b.zone) },
    { header: "Max gewicht (kg)", width: 17, value: (b) => b.maxWeightKg },
    { header: "Max huurtermijn (maanden)", width: 26, value: (b) => b.maxRentalMonths },
    { header: "Prijs per dag", width: 14, value: (b) => euros(b.pricePerDay) },
    { header: "Beschrijving", width: 40, value: (b) => text(b.description) },
    { header: "Past met", width: 24, value: (b) => text(b.compatibleWith.map((id) => codes.get(id) ?? `#${id}`).join(", ")) },
    { header: "Herstelling", width: 13, value: (b) => text(todo(b.needsRepair, b.repairDone)) },
    { header: "Reiniging", width: 13, value: (b) => text(todo(b.needsCleaning, b.cleaningDone)) },
    { header: "Afgeschreven op", width: 16, value: (b) => localDay(b.scrappedAt) },
    { header: "Reden afschrijving", width: 30, value: (b) => text(b.scrapReason) },
    { header: "Toegevoegd op", width: 15, value: (b) => localDay(b.createdAt) },
    { header: "Foto’s", width: 40, value: (b) => text(b.images.map((src) => new URL(assetUrl(src), origin).href).join("\n")) },
  ];
  return sheet("Buggy’s", columns, buggies);
}
