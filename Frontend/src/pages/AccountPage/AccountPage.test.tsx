import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { ApiError } from "@/api/client";
import type { Me } from "@/api/types";
import { errorFields, errorMessage } from "@/lib/errors";
import AccountPage from "./index";

// A field that says what is wrong must not be followed by the server's general message as well

const GENERAL = "Ongeldige invoer";
const FIELD = "Dit veld klopt niet";
const TOO_MANY = "Te veel pogingen";

const me: Me = { id: 1, role: "admin", firstName: "Gwen", lastName: "Peeters", photo: null, email: "gwen@example.com" };
vi.mock("@/context/AuthContext", () => ({ useAuth: () => ({ user: me, setMe: () => {} }) }));
// The real one needs a data router
vi.mock("@/hooks/useUnsavedChanges", () => ({ useLeaveGuard: () => ({ dialog: null, leave: () => {} }) }));
// Static markup cannot submit, so every form starts in the state the real hook has after this error
const failed = vi.hoisted(() => ({ error: null as Error | null }));
vi.mock("@/hooks/useFormSubmit", () => ({
  useFormSubmit: () => ({
    saving: false,
    generalError: errorMessage(failed.error),
    fieldErrors: errorFields(failed.error) ?? {},
    clearErrors: () => {},
    submit: async () => {},
  }),
}));

/** HTML of one form only: all forms on the page share the same error here. */
const renderForm = (labelledBy: string, error: ApiError): string => {
  failed.error = error;
  const html = renderToStaticMarkup(<AccountPage />);
  const form = html.match(/<form.*?<\/form>/gs)?.find((f) => f.includes(`aria-labelledby="${labelledBy}"`));
  if (!form) throw new Error(`No form ${labelledBy}`);
  return form;
};

describe("AccountPage errors", () => {
  it.each([
    ["account-profiel", "image"],
    ["account-profiel", "firstName"],
    ["account-profiel", "lastName"],
    ["account-email", "email"],
    ["account-email", "currentPassword"],
  ])("%s: an error on %s is shown once, without the general error", (form, field) => {
    const html = renderForm(form, new ApiError(400, "VALIDATION_ERROR", GENERAL, { [field]: FIELD }));
    expect(html).toContain(FIELD);
    expect(html).not.toContain(GENERAL);
  });

  it.each(["account-profiel", "account-email"])("%s: an error without a field (429) is still shown", (form) => {
    expect(renderForm(form, new ApiError(429, "TOO_MANY_REQUESTS", TOO_MANY))).toContain(TOO_MANY);
  });
});
