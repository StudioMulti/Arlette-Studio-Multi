import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { OrderDetail } from "@/api/types";
import type { ErrorKind } from "@/lib/errors";
import AdminOrder from "./index";
import { contactChanges, contactOf, hasRunningRental } from "./contact";

const rental: OrderDetail["rentals"][number] = {
  id: 9, buggy: { id: 1, code: "PLBUG001", name: "Belino Prima" },
  startDate: "2026-01-05", endDate: "2026-02-05", months: 1, status: "afgerond", price: 15.6, returnedAt: "2026-02-04",
};
const order: OrderDetail = {
  id: 41, contactName: "Sara Peeters", email: "sara@example.com", phone: "+32470123456",
  babytheek: "Babytheek Gent", volunteer: { id: 3, name: "Jan Allen" },
  createdAt: "2026-01-01T12:00:00.000Z", anonymisedAt: null, rentals: [rental],
};

interface State { data: OrderDetail | null; errorKind: ErrorKind | null; loading: boolean }
const api = vi.hoisted(() => ({ state: {} as unknown }));
vi.mock("@/hooks/useApi", () => ({ useApi: () => ({ error: null, retry: () => {}, ...(api.state as object) }) }));
// The real one needs a data router
vi.mock("@/hooks/useUnsavedChanges", () => ({ useLeaveGuard: () => ({ dialog: null, leave: () => {} }) }));
const form = vi.hoisted(() => ({ generalError: null as string | null, fieldErrors: {} as Record<string, string> }));
vi.mock("@/hooks/useFormSubmit", () => ({ useFormSubmit: () => ({ saving: false, submit: async () => {}, ...form }) }));

const render = (state: Partial<State>) => {
  api.state = { data: null, errorKind: null, loading: false, ...state };
  return renderToStaticMarkup(
    <MemoryRouter initialEntries={["/admin/bestellingen/41"]}>
      <Routes><Route path="/admin/bestellingen/:id" element={<AdminOrder />} /></Routes>
    </MemoryRouter>,
  );
};
const eraseButton = (html: string) => html.match(/<button[^>]*>Persoonsgegevens wissen<\/button>/)?.[0];

afterEach(() => Object.assign(form, { generalError: null, fieldErrors: {} }));

describe("AdminOrder", () => {
  it("shows the family, who placed it and its rentals", () => {
    const html = render({ data: order });
    for (const text of ["Bestelling #41", "Sara Peeters", "sara@example.com", "+32 470 12 34 56", "Jan Allen", "Babytheek Gent",
      "Belino Prima", "PLBUG001", "Afgerond", "€15,60", "Gegevens downloaden"]) expect(html, text).toContain(text);
    expect(eraseButton(html)).not.toContain("disabled");
  });

  it("cannot erase while a rental is running, and says why", () => {
    const html = render({ data: { ...order, rentals: [rental, { ...rental, id: 10, status: "terug" }] } });
    expect(eraseButton(html)).toContain("disabled");
    expect(html).toContain("Wissen kan pas als");
  });

  it("an anonymised order has no form or erase button, but can still be downloaded", () => {
    const html = render({ data: { ...order, contactName: "Geanonimiseerd", email: "", phone: "", anonymisedAt: "2026-03-01T12:00:00.000Z" } });
    expect(html).toContain("zijn gewist op 1 mrt 2026");
    expect(html).not.toContain("<form");
    expect(eraseButton(html)).toBeUndefined();
    expect(html).toContain("Gegevens downloaden");
    expect(html).toContain("Belino Prima");
  });

  it("hides the general error when a field shows its own", () => {
    form.generalError = "Ongeldige invoer";
    expect(render({ data: order })).toContain("Ongeldige invoer");
    form.fieldErrors = { email: "Ongeldig e-mailadres" };
    const html = render({ data: order });
    expect(html).toContain("Ongeldig e-mailadres");
    expect(html).not.toContain("Ongeldige invoer");
  });

  it("has a loading, not found and failed state", () => {
    expect(render({ loading: true })).toContain("Bestelling laden…");
    expect(render({ errorKind: "notFound" })).toContain("Bestelling niet gevonden");
    expect(render({ errorKind: "offline" })).toContain("Opnieuw proberen");
  });
});

describe("contact helpers", () => {
  it("sends only what changed, the phone without spaces", () => {
    const contact = contactOf(order);
    expect(contactChanges(order, contact)).toEqual({});
    expect(contactChanges(order, { ...contact, phone: "+32 470 99 99 99" })).toEqual({ phone: "+32470999999" });
    // An old number in another format stays out while only the name changes
    const old = { ...order, phone: "0470/12.34.56" };
    expect(contactChanges(old, { ...contactOf(old), contactName: "Sara Janssens" })).toEqual({ contactName: "Sara Janssens" });
  });

  it("only afgerond and geannuleerd count as over", () => {
    const withStatus = (status: OrderDetail["rentals"][number]["status"]) => ({ ...order, rentals: [rental, { ...rental, status }] });
    for (const status of ["gereserveerd", "klaar", "opgehaald", "terug"] as const) expect(hasRunningRental(withStatus(status)), status).toBe(true);
    for (const status of ["afgerond", "geannuleerd"] as const) expect(hasRunningRental(withStatus(status)), status).toBe(false);
  });
});
