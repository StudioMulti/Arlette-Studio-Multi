import { afterEach, describe, expect, it, vi } from "vitest";
import { deleteStaffAccount, updateStaffAccount } from "./admins";
import { changeMyEmail, changeMyPassword, removeMyPhoto, requestPasswordReset, resetPassword, updateMe, uploadMyPhoto } from "./auth";
import { getCustomer, getCustomers } from "./customers";
import { getMailTemplates, resetMailTemplate, updateMailTemplate } from "./mailTemplates";
import { eraseOrderData, getOrder, getOrderExport, updateOrderContact } from "./orders";
import {
  createBrand,
  createBuggyCategory,
  createBuggyType,
  deleteBuggyType,
  getBuggyCategories,
  getBuggyTypes,
  renameBuggyCategory,
  renameBuggyType,
  updateBrand,
  updateBuggyTypeChecklist,
} from "./buggies";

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
  ["updateMe", () => updateMe({ firstName: "Gwen", lastName: "Peeters" }), "PUT", "/api/me", { firstName: "Gwen", lastName: "Peeters" }],
  ["removeMyPhoto", () => removeMyPhoto(), "DELETE", "/api/me/photo", undefined],
  ["changeMyEmail", () => changeMyEmail({ email: "gwen@example.com", currentPassword: "oud12345" }), "PUT", "/api/me/email", { email: "gwen@example.com", currentPassword: "oud12345" }],
  ["changeMyPassword", () => changeMyPassword({ currentPassword: "oud12345", newPassword: "nieuw12345" }), "PUT", "/api/me/password", { currentPassword: "oud12345", newPassword: "nieuw12345" }],
  ["createBrand without short", () => createBrand("Joie"), "POST", "/api/brands", { name: "Joie" }],
  ["createBrand with short", () => createBrand("Joie", "JOI"), "POST", "/api/brands", { name: "Joie", short: "JOI" }],
  ["createBrand with empty short", () => createBrand("Joie", ""), "POST", "/api/brands", { name: "Joie" }],
  ["updateBrand without short", () => updateBrand(4, "Joie"), "PUT", "/api/brands/4", { name: "Joie" }],
  ["updateBrand with short", () => updateBrand(4, "Joie", "JOI"), "PUT", "/api/brands/4", { name: "Joie", short: "JOI" }],
  ["createBuggyType", () => createBuggyType("Duobuggy"), "POST", "/api/buggy-types", { name: "Duobuggy" }],
  ["renameBuggyType", () => renameBuggyType(2, "Duo"), "PUT", "/api/buggy-types/2", { name: "Duo" }],
  ["createBuggyType with prefix", () => createBuggyType("Duobuggy", "DB"), "POST", "/api/buggy-types", { name: "Duobuggy", prefix: "DB" }],
  ["getBuggyTypes", () => getBuggyTypes(), "GET", "/api/buggy-types", undefined],
  ["getBuggyCategories", () => getBuggyCategories(), "GET", "/api/buggy-categories", undefined],
  ["createBuggyCategory", () => createBuggyCategory("Drieling"), "POST", "/api/buggy-categories", { name: "Drieling" }],
  ["renameBuggyCategory", () => renameBuggyCategory(2, "Trio"), "PUT", "/api/buggy-categories/2", { name: "Trio" }],
  ["updateBuggyTypeChecklist", () => updateBuggyTypeChecklist(2, { subtitle: "Duo", parts: ["Frame", "Rem"] }), "PUT", "/api/buggy-types/2/checklist", { subtitle: "Duo", parts: ["Frame", "Rem"] }],
  ["getMailTemplates", () => getMailTemplates(), "GET", "/api/mail-templates", undefined],
  ["updateMailTemplate", () => updateMailTemplate("klaar_klant", { to: ["klant"], subject: "S", body: "B" }), "PUT", "/api/mail-templates/klaar_klant", { to: ["klant"], subject: "S", body: "B" }],
  ["getOrder", () => getOrder(5), "GET", "/api/orders/5", undefined],
  ["getOrderExport", () => getOrderExport(5), "GET", "/api/orders/5/export", undefined],
  ["updateOrderContact", () => updateOrderContact(5, { phone: "+32470123456" }), "PATCH", "/api/orders/5", { phone: "+32470123456" }],
  ["getCustomers", () => getCustomers(), "GET", "/api/customers", undefined],
  ["getCustomer", () => getCustomer(5), "GET", "/api/customers/5", undefined],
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
  ["eraseOrderData", () => eraseOrderData(5), "/api/orders/5/personal-data"],
  ["deleteBuggyType", () => deleteBuggyType(2), "/api/buggy-types/2"],
] as const)("%s", (_name, call, path) => {
  it("sends DELETE and resolves undefined on 204", async () => {
    const mock = stubFetch(204);
    await expect(call()).resolves.toBeUndefined();
    expect(sent(mock)).toEqual({ path, method: "DELETE", body: undefined });
  });
});

describe.each([
  ["requestPasswordReset", () => requestPasswordReset("gwen@example.com"), "/api/password/forgot", { email: "gwen@example.com" }],
  ["resetPassword", () => resetPassword("ab".repeat(32), "nieuw12345"), "/api/password/reset", { token: "ab".repeat(32), newPassword: "nieuw12345" }],
] as const)("%s", (_name, call, path, body) => {
  it("sends POST and resolves undefined on 204", async () => {
    const mock = stubFetch(204);
    await expect(call()).resolves.toBeUndefined();
    expect(sent(mock)).toEqual({ path, method: "POST", body });
  });
});

describe("uploadMyPhoto", () => {
  it("posts the file as multipart field image", async () => {
    const mock = stubFetch();
    const file = new File(["x"], "ik.jpg", { type: "image/jpeg" });
    await uploadMyPhoto(file);
    const [url, init] = mock.mock.calls[0];
    expect(new URL(url, "http://x").pathname).toBe("/api/me/photo");
    expect(init?.method).toBe("POST");
    expect(init?.body).toBeInstanceOf(FormData);
    expect((init?.body as FormData).get("image")).toBe(file);
  });
});
