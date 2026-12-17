import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { pageTitle } from "@/lib/routes";
import ForgotPasswordSentPage from "@/pages/ForgotPasswordSentPage";
import ForgotPasswordPage from "./index";
import { submitForgot } from "./submitForgot";

// No DOM environment is installed (vitest runs in node), so the form's submit step is called directly
// and the page it navigates to is rendered on its own.

// A plain function, not vi.fn(): that one handles a rejected promise itself and would hide a missing catch
const request = vi.hoisted(() => ({
  emails: [] as string[],
  answer: (): Promise<void> => Promise.resolve(),
}));
vi.mock("@/api", async (original) => ({
  ...(await original<typeof import("@/api")>()),
  requestPasswordReset: (email: string) => {
    request.emails.push(email);
    return request.answer();
  },
}));

const render = (path: string) =>
  renderToStaticMarkup(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/wachtwoord-vergeten" element={<ForgotPasswordPage />} />
        <Route path="/wachtwoord-vergeten/verzonden" element={<ForgotPasswordSentPage />} />
      </Routes>
    </MemoryRouter>,
  );

beforeEach(() => {
  request.emails = [];
});

describe("forgot password", () => {
  it("goes to the confirmation page while the request is still pending", () => {
    request.answer = () => new Promise(() => {});
    const navigate = vi.fn();
    expect(submitForgot(" gwen@example.com ", navigate)).toBeNull();
    expect(request.emails).toEqual(["gwen@example.com"]);
    expect(navigate).toHaveBeenCalledExactlyOnceWith("/wachtwoord-vergeten/verzonden");
  });

  it("goes there too when the request fails, and catches the rejection", async () => {
    // vitest fails the run on an unhandled rejection
    request.answer = () => Promise.reject(new Error("Te veel pogingen"));
    const navigate = vi.fn();
    expect(submitForgot("gwen@example.com", navigate)).toBeNull();
    await new Promise((resolve) => setTimeout(resolve));
    expect(navigate).toHaveBeenCalledExactlyOnceWith("/wachtwoord-vergeten/verzonden");
  });

  it("an address the backend would refuse is reported and not sent", () => {
    const navigate = vi.fn();
    expect(submitForgot("gwen@example", navigate)).toBe("Ongeldig e-mailadres");
    expect(request.emails).toEqual([]);
    expect(navigate).not.toHaveBeenCalled();
  });

  it("the confirmation page works when opened directly", () => {
    const html = render("/wachtwoord-vergeten/verzonden");
    expect(html).toContain("Als er een account bestaat voor het opgegeven e-mailadres");
    expect(html).toContain("1 uur geldig");
    expect(html).toContain("ongewenste e-mail");
    expect(html).toMatch(/href="\/login"[^>]*>Terug naar inloggen/);
    expect(pageTitle("/wachtwoord-vergeten/verzonden")).toBe("Controleer je e-mail – Arlette");
  });

  it("the form itself shows no confirmation", () => {
    const html = render("/wachtwoord-vergeten");
    expect(html).toContain("Stuur herstellink");
    expect(html).not.toContain("Controleer je e-mail");
  });
});
