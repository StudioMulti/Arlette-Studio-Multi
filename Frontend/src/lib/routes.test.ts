import { describe, expect, it } from "vitest";
import { pageTitle, SITE_TITLE } from "./routes";

describe("pageTitle", () => {
  it("names each route", () => {
    expect(pageTitle("/winkelwagen")).toBe("Winkelwagen – Arlette");
    expect(pageTitle("/winkelwagen/bevestiging")).toBe("Reservatie – Arlette");
    expect(pageTitle("/admin/buggies/nieuw")).toBe("Nieuwe buggy – Arlette");
    expect(pageTitle("/admin/buggies/12")).toBe("Buggy bewerken – Arlette");
    expect(pageTitle("/admin/vrijwilligers/medewerker/3")).toBe("Accounts – Arlette");
    expect(pageTitle("/admin/bestellingen/12")).toBe("Bestelling – Arlette");
    expect(pageTitle("/admin/gezinnen")).toBe("Gezinnen – Arlette");
    expect(pageTitle("/catalogus/")).toBe("Catalogus – Arlette");
    expect(pageTitle("/account")).toBe("Mijn account – Arlette");
    expect(pageTitle("/wachtwoord-vergeten")).toBe("Wachtwoord vergeten – Arlette");
    expect(pageTitle("/wachtwoord-herstellen")).toBe("Nieuw wachtwoord instellen – Arlette");
  });

  it("falls back to the site title and leaves the passport alone", () => {
    expect(pageTitle("/bestaat-niet")).toBe(SITE_TITLE);
    expect(pageTitle("/admin/buggies/12/paspoort")).toBeNull();
  });
});
