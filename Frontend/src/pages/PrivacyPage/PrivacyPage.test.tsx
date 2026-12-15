import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";
import { organisation } from "@/lib/organisation";
import PrivacyPage from "./index";

// The statement has a part for families and one for staff; each fact belongs in the right one

const html = renderToStaticMarkup(<MemoryRouter><PrivacyPage /></MemoryRouter>);
const article = html.slice(html.indexOf("<article"), html.indexOf("</article>"));
const text = (part: string) => part.replace(/<[^>]+>/g, "").replace(/\s+/g, " ");

const split = article.indexOf("<section");
const families = text(article.slice(0, split));
const staff = text(article.slice(split));

describe("PrivacyPage", () => {
  it("tells families what is kept, who sees it and how to have it erased", () => {
    expect(split).toBeGreaterThan(0);
    expect(families).toContain("de periode en de prijs");
    expect(families).toContain("in de browser van die persoon");
    expect(families).toMatch(/Technici.*niet uw e-mailadres of de prijs/);
    expect(families).toContain(organisation.retention);
    expect(families).toContain("er een kopie van krijgen");
    expect(families).toContain("halen we uw naam, e-mailadres en telefoonnummer weg");
    expect(families).toContain("E-mails die al verstuurd zijn, kunnen we niet terughalen");
  });

  it("keeps the account details in the staff part", () => {
    expect(staff).toContain("Voor medewerkers (vrijwilligers, technici en beheerders)");
    expect(staff).toContain("profielfoto");
    expect(staff).toContain("uw babytheek");
    expect(staff).toContain("Beheerders kunnen die code lezen");
    expect(staff).toContain("een link die 1 uur geldig is");
    expect(staff).toContain("Cookie sid");
    expect(staff).toContain("Winkelwagen");
    expect(families).not.toMatch(/inlogcode|profielfoto|\bsid\b|winkelwagen/i);
  });

  it("states the shared facts once", () => {
    const all = families + staff;
    for (const fact of ["Verantwoordelijk is", "Drukpersstraat 35", "De website werkt alleen over een versleutelde verbinding"]) {
      expect(all.split(fact)).toHaveLength(2);
    }
  });

  it("has one h1 and skips no heading level", () => {
    const levels = [...html.matchAll(/<h([1-6])[\s>]/g)].map(([, level]) => Number(level));
    expect(levels[0]).toBe(1);
    expect(levels.filter((l) => l === 1)).toHaveLength(1);
    levels.slice(1).forEach((level, i) => expect(level).toBeLessThanOrEqual(levels[i] + 1));
  });
});
