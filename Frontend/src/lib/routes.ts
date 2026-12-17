import type { Role } from "@/api/types";

/** Landing route per role after login (App.tsx HomeRedirect + RequireRole). */
export const ROLE_HOME: Record<Role, string> = {
  admin: "/admin",
  technieker: "/admin",
  vrijwilliger: "/catalogus",
};

/** Browser tab title when no page sets its own (index.html has the same text). */
export const SITE_TITLE = "Arlette – buggy-uitleen";

// First match wins, so deeper paths come before their parents.
const PAGE_TITLES: [pattern: RegExp, title: string][] = [
  [/^\/login$/, "Inloggen"],
  [/^\/privacy$/, "Privacyverklaring"],
  [/^\/wachtwoord-vergeten$/, "Wachtwoord vergeten"],
  [/^\/wachtwoord-vergeten\/verzonden$/, "Controleer uw e-mail"],
  [/^\/wachtwoord-herstellen$/, "Nieuw wachtwoord instellen"],
  [/^\/catalogus$/, "Catalogus"],
  [/^\/bouw-je-buggy$/, "Bouw je buggy"],
  [/^\/buggy\/[^/]+$/, "Buggy"],
  [/^\/winkelwagen\/bevestiging$/, "Reservatie"],
  [/^\/winkelwagen$/, "Winkelwagen"],
  [/^\/admin$/, "Dashboard"],
  [/^\/admin\/buggies\/nieuw$/, "Nieuwe buggy"],
  [/^\/admin\/buggies\/[^/]+$/, "Buggy bewerken"],
  [/^\/admin\/buggies$/, "Buggy’s"],
  [/^\/admin\/werkplaats$/, "Werkplaats"],
  [/^\/admin\/bestellingen\/[^/]+$/, "Bestelling"],
  [/^\/admin\/gezinnen$/, "Gezinnen"],
  [/^\/admin\/website$/, "Website"],
  [/^\/admin\/vrijwilligers(\/.*)?$/, "Accounts"],
  [/^\/account$/, "Mijn account"],
];

/**
 * Document title for a route, e.g. "Winkelwagen – Arlette". Null for the
 * buggy passport: that page sets its own title (for printing).
 */
export function pageTitle(pathname: string): string | null {
  if (/^\/admin\/buggies\/[^/]+\/paspoort$/.test(pathname)) return null;
  const path = pathname.length > 1 ? pathname.replace(/\/+$/, "") : pathname;
  const match = PAGE_TITLES.find(([pattern]) => pattern.test(path));
  return match ? `${match[1]} – Arlette` : SITE_TITLE;
}
