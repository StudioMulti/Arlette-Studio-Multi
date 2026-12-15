import { requestPasswordReset } from "@/api";
import { isEmail } from "@/lib/email";

export const SENT_PATH = "/wachtwoord-vergeten/verzonden";

/**
 * Sends the request and goes to the confirmation page without waiting for the answer. Failures are dropped
 * on purpose: everyone sees the same page, so nothing tells whether an account exists.
 * Returns the problem with the email, or null when the request was sent.
 */
export function submitForgot(email: string, navigate: (path: string) => unknown): string | null {
  if (!isEmail(email)) return "Ongeldig e-mailadres";
  requestPasswordReset(email.trim()).catch(() => {});
  void navigate(SENT_PATH);
  return null;
}
