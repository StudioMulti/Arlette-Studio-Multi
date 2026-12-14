import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import type { Buggy } from "@/api/types";
import Warnings from "./Warnings";

// Smoke test: which banners show for whom

const full = { images: ["/a.jpg"], seatType: "omkeerbaar", model: "X", description: "Y", color: "grijs", status: "beschikbaar" };
const data = vi.hoisted(() => ({
  buggies: [] as Buggy[],
  settings: { minimumPrice: 1, minimumPriceCheckedAt: null as string | null },
}));
vi.mock("@/api", async (original) => ({
  ...(await original<typeof import("@/api")>()),
  getBuggies: () => data.buggies,
  getSettings: () => data.settings,
}));
vi.mock("@/hooks/useApi", () => ({
  useApi: (fetcher: () => unknown) => {
    const result = fetcher();
    return { data: result instanceof Promise ? null : result, error: null, errorKind: null, loading: false, retry: () => {} };
  },
}));

const render = (isAdmin: boolean) =>
  renderToStaticMarkup(<MemoryRouter><Warnings isAdmin={isAdmin} /></MemoryRouter>);

describe("dashboard warnings", () => {
  it("nothing to say: no banners", () => {
    data.buggies = [{ id: 1, ...full } as unknown as Buggy];
    data.settings.minimumPriceCheckedAt = new Date().toISOString().slice(0, 10);
    expect(render(true)).toBe("");
  });

  it("colour and missing info for everyone, price check for admins only", () => {
    data.buggies = [
      { id: 1, name: "Kite", code: "K1", ...full, color: null, images: [] } as unknown as Buggy,
      { id: 2, name: "Weg", code: "W1", ...full, color: null, status: "afgeschreven" } as unknown as Buggy,
    ];
    data.settings.minimumPriceCheckedAt = null;
    const tech = render(false);
    expect(tech).toContain("1 buggy zonder kleur");
    expect(tech).toContain("kleur=geen");
    expect(tech).toContain("1 buggy met ontbrekende info");
    expect(tech).toContain("foto");
    expect(tech).not.toContain("minimumprijs");
    expect(render(true)).toContain("Is deze nog actueel?");
  });
});
