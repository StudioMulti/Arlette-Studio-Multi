import { afterEach, describe, expect, it, vi } from "vitest";
import { deleteStaffAccount, updateStaffAccount } from "./admins";
import { getMailTemplates, resetMailTemplate, updateMailTemplate } from "./mailTemplates";
import {
  createBrand,
  createBuggyType,
  deleteBuggyType,
  getBuggyTypes,
  renameBuggyType,
  updateBrand,
  updateBuggyTypeChecklist,
} from "./buggies";
import {
  createFeature,
  createFeatureCategory,
  deleteFeature,
  deleteFeatureCategory,
  getFeatureCategories,
  renameFeatureCategory,
  updateFeature,
} from "./features";

// Pins url, method and body of each endpoint against the contract (client.test.ts covers the rest).
const stubFetch = (status = 200, body: unknown = {}) => {
  const mock = vi.fn<(url: string, init?: RequestInit) => Promise<Response>>(
    async () => (status === 204 ? new Response(null, { status }) : new Response(JSON.stringify(body), { status })),
  );
  vi.stubGlobal("fetch", mock);
  return mock;
};

const sent = (mock: ReturnType<typeof stubFetch>) => {
  const [url, init] = mock.mock.calls[0];
  return {
    path: new URL(url, "http://x").pathname,
    method: init?.method ?? "GET",
    body: typeof init?.body === "string" ? JSON.parse(init.body) : undefined,
  };
};

afterEach(() => {
  vi.unstubAllGlobals();
});

const staff = { role: "technieker" as const, firstName: "Jens", lastName: "Tech", email: "jens@example.com" };

describe.each([
  ["updateStaffAccount without password", () => updateStaffAccount(3, staff), "PUT", "/api/admins/3", staff],
  ["updateStaffAccount with password", () => updateStaffAccount(3, { ...staff, password: "geheim123" }), "PUT", "/api/admins/3", { ...staff, password: "geheim123" }],
  ["createBrand without short", () => createBrand("Joie"), "POST", "/api/brands", { name: "Joie" }],
  ["createBrand with short", () => createBrand("Joie", "JOI"), "POST", "/api/brands", { name: "Joie", short: "JOI" }],
  ["createBrand with empty short", () => createBrand("Joie", ""), "POST", "/api/brands", { name: "Joie" }],
  ["updateBrand without short", () => updateBrand(4, "Joie"), "PUT", "/api/brands/4", { name: "Joie" }],
  ["updateBrand with short", () => updateBrand(4, "Joie", "JOI"), "PUT", "/api/brands/4", { name: "Joie", short: "JOI" }],
  ["createBuggyType", () => createBuggyType("Duobuggy"), "POST", "/api/buggy-types", { name: "Duobuggy" }],
  ["renameBuggyType", () => renameBuggyType(2, "Duo"), "PUT", "/api/buggy-types/2", { name: "Duo" }],
  ["createBuggyType with prefix", () => createBuggyType("Duobuggy", "DB"), "POST", "/api/buggy-types", { name: "Duobuggy", prefix: "DB" }],
  ["getBuggyTypes", () => getBuggyTypes(), "GET", "/api/buggy-types", undefined],
  ["updateBuggyTypeChecklist", () => updateBuggyTypeChecklist(2, { subtitle: "Duo", parts: ["Frame", "Rem"] }), "PUT", "/api/buggy-types/2/checklist", { subtitle: "Duo", parts: ["Frame", "Rem"] }],
  ["getFeatureCategories", () => getFeatureCategories(), "GET", "/api/feature-categories", undefined],
  ["createFeatureCategory", () => createFeatureCategory("wielen"), "POST", "/api/feature-categories", { name: "wielen" }],
  ["renameFeatureCategory", () => renameFeatureCategory(5, "banden"), "PUT", "/api/feature-categories/5", { name: "banden" }],
  ["createFeature", () => createFeature({ categoryId: 5, label: "Zand", info: "" }), "POST", "/api/features", { categoryId: 5, label: "Zand", info: "" }],
  ["updateFeature", () => updateFeature(7, { categoryId: 5, label: "Zand" }), "PUT", "/api/features/7", { categoryId: 5, label: "Zand" }],
  ["getMailTemplates", () => getMailTemplates(), "GET", "/api/mail-templates", undefined],
  ["updateMailTemplate", () => updateMailTemplate("klaar_klant", { to: ["klant"], subject: "S", body: "B" }), "PUT", "/api/mail-templates/klaar_klant", { to: ["klant"], subject: "S", body: "B" }],
  ["resetMailTemplate", () => resetMailTemplate("klaar_klant"), "DELETE", "/api/mail-templates/klaar_klant", undefined],
] as const)("%s", (_name, call, method, path, body) => {
  it(`sends ${method} ${path}`, async () => {
    const mock = stubFetch();
    await call();
    expect(sent(mock)).toEqual({ path, method, body });
  });
});

describe.each([
  ["deleteStaffAccount", () => deleteStaffAccount(3), "/api/admins/3"],
  ["deleteBuggyType", () => deleteBuggyType(2), "/api/buggy-types/2"],
  ["deleteFeatureCategory", () => deleteFeatureCategory(5), "/api/feature-categories/5"],
  ["deleteFeature", () => deleteFeature(7), "/api/features/7"],
] as const)("%s", (_name, call, path) => {
  it("sends DELETE and resolves undefined on 204", async () => {
    const mock = stubFetch(204);
    await expect(call()).resolves.toBeUndefined();
    expect(sent(mock)).toEqual({ path, method: "DELETE", body: undefined });
  });
});
