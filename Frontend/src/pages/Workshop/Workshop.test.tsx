import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import type { Buggy, BuggyStatus, RentalStatus, StaffRental } from "@/api/types";
import Workshop from "./index";
import { matchesRental } from "./search";

// Smoke test: every tab renders as the same table, without intake ids or phone links

const buggy = (over: Partial<Buggy>): Buggy => ({
  id: 1, code: "PLBUG001", intakeId: "IN-77", name: "Belino Prima", type: "plooibuggy", categories: [],
  brand: "Belino", model: "", color: null, seatType: null, status: "beschikbaar",
  zone: "1A", maxWeightKg: 15, maxRentalMonths: 12, compatibleWith: [],
  pricePerDay: 100, description: "", images: [], needsRepair: false, needsCleaning: false,
  repairDone: false, cleaningDone: false, scrappedAt: null, scrapReason: null, statusBeforeScrap: null, createdAt: "", ...over,
});

const data = {
  buggies: [
    buggy({ id: 1, status: "te_inspecteren", needsRepair: true, needsCleaning: true }),
    buggy({ id: 2, status: "te_herstellen", needsRepair: false, needsCleaning: true, repairDone: true }),
    buggy({ id: 3, status: "af_te_schrijven", scrapReason: "Frame gebroken" }),
    buggy({ id: 5, name: "Nieuwe Kite", status: "intake", needsRepair: true, needsCleaning: true }),
  ],
  rentals: [{
    id: 9, orderId: 41, status: "gereserveerd", contactName: "Gezin Peeters", phone: "0470 12 34 56", email: "a@b.be",
    babytheek: "Babytheek Gent", municipality: "Gentbrugge",
    startDate: "2026-12-01", endDate: "2026-12-31",
    buggy: { id: 1, name: "Belino Prima", code: "PLBUG001", intakeId: "IN-77", zone: "1A" },
  }] as unknown as StaffRental[],
};

const auth = vi.hoisted(() => ({ role: "admin" }));
vi.mock("@/context/AuthContext", () => ({ useAuth: () => ({ user: { role: auth.role } }) }));
// The api returns data right away (no promise), so the useApi stub can hand it over during the render
const asked = vi.hoisted(() => ({ statuses: [] as string[], rentals: [] as string[] }));
vi.mock("@/api", async (original) => ({
  ...(await original<typeof import("@/api")>()),
  getStaffRentals: (statuses: RentalStatus[] = []) => {
    asked.rentals = statuses;
    return data.rentals;
  },
  getBuggies: ({ status }: { status: BuggyStatus[] }) => {
    asked.statuses = status;
    return data.buggies.filter((b) => status.includes(b.status));
  },
}));
vi.mock("@/hooks/useApi", () => ({
  useApi: (fetcher: () => unknown) => ({ data: fetcher(), error: null, errorKind: null, loading: false, retry: () => {} }),
}));

const render = (tab: string) =>
  renderToStaticMarkup(<MemoryRouter initialEntries={[`/admin/werkplaats?tab=${tab}`]}><Workshop /></MemoryRouter>);

describe("Workshop", () => {
  it.each(["intake", "reservaties", "inspectie", "onderhoud", "buitengebruik"])("%s renders a table without intake ids", (tab) => {
    const html = render(tab);
    expect(html).toContain("<table");
    expect(html).not.toContain("IN-77");
  });

  it("phone is plain text, not a link", () => {
    const html = render("reservaties");
    expect(html).toContain("+32 470 12 34 56");
    expect(html).not.toContain("tel:");
  });

  it("a technieker has onderhoud, but no afgeschreven tab or buggies", () => {
    auth.role = "technieker";
    try {
      expect(render("onderhoud")).toContain(">Onderhoud");
      expect(asked.statuses).toContain("te_herstellen");
      expect(asked.statuses).not.toContain("afgeschreven");
    } finally {
      auth.role = "admin";
    }
  });

  it("historiek lists returned, finished and cancelled rentals for an admin, latest first, with their status", () => {
    const first = data.rentals[0];
    data.rentals.push(
      { ...first, id: 10, orderId: 42, status: "afgerond", contactName: "Gezin Oud" },
      { ...first, id: 11, orderId: 43, status: "geannuleerd", contactName: "Gezin Nieuw" },
      { ...first, id: 12, orderId: 44, status: "terug", contactName: "Gezin Terug" },
    );
    try {
      const html = render("historiek");
      expect(asked.rentals).toEqual(expect.arrayContaining(["gereserveerd", "klaar", "opgehaald", "terug", "afgerond", "geannuleerd"]));
      for (const id of [42, 43, 44]) expect(html).toContain(`href="/admin/bestellingen/${id}"`);
      for (const label of ["Afgerond", "Geannuleerd", "Terug, in inspectie"]) expect(html).toContain(label);
      expect(html.indexOf("Gezin Nieuw")).toBeLessThan(html.indexOf("Gezin Oud"));
      expect(html).not.toContain("Gezin Peeters");
    } finally {
      data.rentals.splice(1);
    }
  });

  it("only an admin gets the order link and historiek", () => {
    expect(render("reservaties")).toContain('href="/admin/bestellingen/41"');
    auth.role = "technieker";
    try {
      for (const tab of ["reservaties", "historiek"]) {
        const html = render(tab);
        expect(html).not.toContain("/admin/bestellingen/");
        expect(html).not.toContain("Historiek");
      }
      expect(asked.rentals).toEqual([]);
    } finally {
      auth.role = "admin";
    }
  });

  it("onderhoud has one button to finish everything", () => {
    data.buggies.push(buggy({ id: 4, status: "in_reparatie", needsRepair: true, needsCleaning: true }));
    try {
      expect(render("onderhoud")).toContain("Alles gedaan");
    } finally {
      data.buggies.pop();
    }
  });

  it("onderhoud ticks off what is done, and leaves out what was never needed", () => {
    expect(render("onderhoud")).toMatch(/Herstellen<span[^>]*>.*?\(gedaan\)/);
    data.buggies[1].repairDone = false;
    try {
      expect(render("onderhoud")).not.toContain("Herstellen");
    } finally {
      data.buggies[1].repairDone = true;
    }
  });

  it.each(["intake", "inspectie", "onderhoud"])("%s has the passport in its own last column", (tab) => {
    expect(render(tab)).toMatch(/<td class="[^"]*"><div[^>]*><button[^>]*>Paspoort<\/button><\/div><\/td><\/tr>/);
  });


  it("intake is the first tab, but reservaties opens by default", () => {
    const html = renderToStaticMarkup(<MemoryRouter initialEntries={["/admin/werkplaats"]}><Workshop /></MemoryRouter>);
    const tabs = [...html.matchAll(/role="tab" aria-selected="(true|false)"[^>]*>([^<]+)/g)].map((m) => [m[2].trim(), m[1]]);
    expect(tabs[0]).toEqual(["Intake", "false"]);
    expect(tabs.find(([, selected]) => selected === "true")?.[0]).toBe("Reservaties");
  });

  it("intake inspects new buggies like returned ones", () => {
    const html = render("intake");
    expect(html).toContain("Nieuwe Kite");
    expect(html).toContain("Nagekeken: naar onderhoud");
    expect(html).not.toContain("Belino Prima");
  });

  it("buiten gebruik shows the reason", () => {
    expect(render("buitengebruik")).toContain("Frame gebroken");
  });

  it("rental tabs have a search and show babytheek and gemeente", () => {
    for (const tab of ["reservaties", "ophalen"]) expect(render(tab)).toContain('type="search"');
    expect(render("reservaties")).toContain("Babytheek Gent · Gentbrugge");
  });

  it("search matches babytheek, gemeente, name, buggy and code, every word", () => {
    const r = data.rentals[0];
    for (const q of ["", "gent", "GENTBRUGGE", "peeters", "belino", "plbug001", "0470123456", "1a", "gent prima"]) {
      expect(matchesRental(r, q), q).toBe(true);
    }
    for (const q of ["antwerpen", "IN-77", "peeters kite"]) expect(matchesRental(r, q), q).toBe(false);
  });
});
