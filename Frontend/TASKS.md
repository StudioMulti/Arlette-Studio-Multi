# Frontend TASKS

Source of truth for screens: Figma file **"Prototype Arlette FINAL"**, page **design**
(everything except the `Scrapyard` section). Figma node IDs are given per screen so you can look them up fast.

Stack (already set up): Vite, React 19 + React Compiler, TypeScript, react-router-dom 7, CSS modules, `@` alias → `src/`.
Backend counterpart: `../Backend/TASKS.md`. **Section "API contract" is identical in both files. If you change it, change it in both files in the same commit and tell the other dev.**

---

## API contract (shared — keep in sync with Backend/TASKS.md)

### General rules
- All endpoints live under **`/api`**. The frontend dev server proxies `/api` → backend (`http://localhost:$PORT`), so the browser sees same-origin requests.
- JSON everywhere (`Content-Type: application/json`), except image upload (`multipart/form-data`).
- Field names are **camelCase** in JSON. (DB columns may be snake_case; convert in the controller.)
- Auth = **httpOnly session cookie** (`sid`). Frontend always sends `credentials: "include"`.
- Dates: ISO strings `YYYY-MM-DD` (date only) or full ISO 8601 for timestamps.
- Money: number in euros with 2 decimals (`15.6`), never strings.
- Success responses return the resource (or array) **directly**, no wrapper.
- Errors always use this shape, with a matching HTTP status:
  ```json
  { "error": { "code": "VALIDATION_ERROR", "message": "Human readable (Dutch ok)", "fields": { "email": "Ongeldig e-mailadres" } } }
  ```
  `fields` is only present for `VALIDATION_ERROR`.
  Codes: `VALIDATION_ERROR` (400), `UNAUTHENTICATED` (401), `FORBIDDEN` (403), `NOT_FOUND` (404), `CONFLICT` (409), `TOO_MANY_REQUESTS` (429, with `Retry-After`), `INTERNAL` (500).
- List endpoints return a plain array (dataset is small; no pagination for now).

### Shared types
```ts
// technieker: the werkplaats (rentals, inspection, repair) and buggy edits; reads catalogue data.
// No prices, customer email, ordering, volunteers, settings, theme or accounts.
type Role = "admin" | "technieker" | "vrijwilliger";
type StaffRole = "admin" | "technieker";

interface User {
  id: number;
  role: Role;
  firstName: string;      // shown in navbar ("<Eerste naam werker>") and "Welkom, Gwen"
  lastName: string;
}

/** The logged-in user's own account: POST /api/login, GET /api/me and every /api/me* endpoint. */
interface Me extends User {
  photo: string | null;   // "/api/uploads/abc.jpg" or null (only the owner and admins can GET it)
  email: string | null;   // admin/technieker: their login email; vrijwilliger: null
}

/** GET /api/admins: an email + password account. */
interface StaffAccount extends User { email: string }

// intake for every new buggy, gereserveerd/uitgeleend come from rentals, te_inspecteren from a return, af_te_schrijven/afgeschreven from scrapping.
// Only beschikbaar, te_herstellen and in_reparatie are set by hand (BuggyInput, PATCH /status).
type BuggyStatus = "beschikbaar" | "gereserveerd" | "uitgeleend" | "te_inspecteren" | "te_herstellen"
  | "in_reparatie" | "af_te_schrijven" | "afgeschreven" | "intake";

type RentalStatus = "gereserveerd" | "klaar" | "opgehaald" | "terug" | "afgerond" | "geannuleerd";

/** GET /api/rentals. A technieker gets no email or prices. */
interface StaffRental {
  id: number; orderId: number | null; status: RentalStatus;
  startDate: string; endDate: string | null; returnedAt: string | null;   // YYYY-MM-DD
  contactName: string; phone: string;
  buggy: { id: number; code: string; name: string; intakeId: string; zone: string; status: BuggyStatus };
  email?: string; months?: number | null; days?: number | null; pricePerDay?: number | null; price?: number | null; // admin only
}

type BuggyTypeName = string;  // must be in GET /api/buggy-types; defaults "plooibuggy" | "onderstel" | "draagmand" | "zitje"
type BuggyColor = "beige" | "blauw" | "bruin" | "grijs" | "groen" | "oranje" | "multi";
type SeatType = "tegen_rijrichting" | "met_rijrichting" | "omkeerbaar";

interface Buggy {
  id: number;
  code: string;               // "PLBUG001" = type prefix + brand short + per-brand counter; set once on create. Passport, sticker and re-intake code
  intakeId: string;           // code given at the first intake of a donated buggy; "" = none
  name: string;               // "Belino Prima"
  type: BuggyTypeName;        // stored in its canonical spelling
  categories: string[];       // "Type buggy": BuggyCategory keys, [] = none. Left out of a PUT = unchanged
  brand: string;              // must be in GET /api/brands; stored in its canonical spelling
  model: string;              // required; the BuggyForm "Model" field sets it to the name
  color: BuggyColor | null;
  seatType: SeatType | null;
  status: BuggyStatus;
  zone: string;               // "1A"
  maxWeightKg: number;        // 15
  maxRentalMonths: number;    // 12 => frontend renders "Tot 1 jaar"
  compatibleWith: number[];   // "past met" buggy ids; mutual (saving A updates B's list too)
  pricePerDay?: number;       // euro per dag, >= settings.minimumPrice. Left out for a technieker
  description: string;        // "" = none
  images: string[];           // absolute-path URLs, e.g. "/api/uploads/abc.jpg"; [] = no image yet
  isNew: boolean;             // "Nieuw!" badge, otherwise "Pre-Loved"
  needsRepair: boolean;       // werkplaats: repair still to do
  needsCleaning: boolean;     // werkplaats: cleaning still to do
  repairDone: boolean;        // werkplaats: repair done in onderhoud (false if never needed)
  cleaningDone: boolean;      // werkplaats: cleaning done in onderhoud (false if never needed)
  scrappedAt: string | null;  // ISO time an admin scrapped it; deleted 14 days later
  scrapReason: string | null; // why it was proposed for scrapping
  statusBeforeScrap: BuggyStatus | null; // where it was proposed from; "keep it" goes back there
  createdAt: string;
}

type BuggyInput = Omit<Buggy, "id" | "code" | "images" | "createdAt" | "needsRepair" | "needsCleaning" | "scrappedAt" | "scrapReason" | "statusBeforeScrap">;

interface Brand { id: number; name: string; short: string; buggyCount: number }   // short = exactly 3 chars, used in codes
interface BuggyType {        // prefix = first 2 letters, derived
  id: number; name: string; prefix: string; buggyCount: number;
  subtitle: string;           // passport: line under the title ("ééndelige buggy", "Ligmand", …)
  parts: string[];            // passport checklist rows, in print order; a new type starts with the plooibuggy parts
}

interface BuggyCategory {    // "Type buggy", the catalogue filter; a buggy can have several
  id: number; name: string; buggyCount: number;
  key: string;                // used in filter links, derived from the name on create, never changes
}

interface Volunteer {
  id: number;
  firstName: string;
  lastName: string;
  code: string;               // 6-digit login code, e.g. "075647" (string! leading zeros)
  municipality: string;       // "Gemeente", "" = not filled in
  photo: string | null;       // absolute-path URL, e.g. "/api/uploads/abc.jpg"
}
type VolunteerInput = { firstName: string; lastName: string; municipality?: string; babytheekId: number }; // code is always generated; babytheekId required

type AdminInput = { role?: StaffRole; firstName: string; lastName: string; email: string; password: string }; // password 8+ chars; role defaults to admin
type StaffAccountInput = { role: StaffRole; firstName: string; lastName: string; email: string; password?: string }; // PUT: password left out = unchanged

interface Settings {
  bufferDays: number;         // "Minimum buffer": earliest start date = today + bufferDays
  maxBufferDays: number;      // "Maximum buffer": latest start date = today + maxBufferDays (>= bufferDays). Default 112 (16 weeks)
  maxRentalDays: number;      // "Max huurtermijn": longest rental period in days; the cart offers only month counts that fit. Default 365
  minimumPrice?: number;      // "Minimum prijs 15,60"; raising it raises every buggy below it. Left out for a technieker
}

/** GET /api/mail-templates (admin): one rental-flow mail. {naam} = placeholder, filled in when sent. */
interface MailTemplate {
  key: string;                          // e.g. "order_klant", "geannuleerd_staff"
  moment: string;                       // "Reservering gemaakt", "Klaar om opgehaald te worden", …
  to: ("klant" | "babytheek" | "arlette")[]; // current recipients; [] = not sent
  subject: string; body: string;        // current text
  custom: boolean;                      // false = default recipients and text
  defaultTo: ("klant" | "babytheek" | "arlette")[];
  defaultSubject: string; defaultBody: string;
  placeholders: Record<string, string>; // name → what it holds; only these are allowed
}
type MailTemplateInput = { to: ("klant" | "babytheek" | "arlette")[]; subject: string; body: string };

/** GET /api/settings/below-minimum-price?price= */
interface BelowMinimumBuggy { id: number; code: string; name: string; pricePerDay: number }

interface Theme {             // "Website-Kleuren", all hex "#RRGGBB"
  background1: string;
  background2: string;
  textOnBackground1: string;
  textOnBackground2: string;
  textOnButton: string;
  accent1: string;
  accent2: string;
}

interface DashboardStats {
  accounts?: Record<Role, number>;            // admins only: number of accounts per role
  buggies: Record<BuggyStatus, number>;       // every status, 0 if none
}

interface RentalRequest {
  buggyId: number;
  contactName: string;
  email: string;
  phone: string;
  startDate: string;          // YYYY-MM-DD, must be >= today + bufferDays
}

// Cart ("mijn lijst") -> one order with a rental per buggy. All or nothing.
interface OrderItemRequest {
  buggyId: number;
  startDate: string;          // YYYY-MM-DD, today + bufferDays .. today + maxBufferDays
  months: number;             // >= 1, <= buggy.maxRentalMonths, and startDate..endDate <= settings.maxRentalDays days. The minimum may be raised later (Backend/src/constants/rental.js + Frontend/src/lib/rental.ts)
}

interface OrderRequest {
  contactName: string;        // customer's full name
  email: string;
  phone: string;
  items: OrderItemRequest[];  // at least 1, each buggy once
}

interface Order {
  id: number;
  contactName: string;
  email: string;
  phone: string;
  totalPrice: number;         // euro, sum of the item prices (calculated by the backend)
  items: (OrderItemRequest & {
    rentalId: number;
    endDate: string;          // startDate + months (clamped to month end)
    pricePerDay: number;      // euro, the buggy's price when the order was placed
    days: number;             // startDate..endDate
    price: number;            // euro, pricePerDay × days rounded to cents (confirmed by the client)
  })[];
}

/** GET /api/orders/:id (admin only: holds the family's email). */
interface OrderDetail {
  id: number;
  contactName: string;          // "Geanonimiseerd" once erased
  email: string;                // "" once erased
  phone: string;                // "" once erased
  babytheek: string | null;     // name; null = none
  volunteer: { id: number; name: string } | null; // who placed it; null = account deleted
  createdAt: string;            // ISO time
  anonymisedAt: string | null;  // ISO time the contact details were erased
  rentals: {
    id: number;
    buggy: { id: number; code: string; name: string };
    startDate: string;          // YYYY-MM-DD
    endDate: string | null;     // planned return; null for old rentals without months
    months: number | null;
    status: RentalStatus;
    price: number | null;       // euro; null for old rentals without a price
    returnedAt: string | null;  // YYYY-MM-DD
  }[];
}

/** PATCH /api/orders/:id: at least one field, same rules as OrderRequest. */
type OrderContactInput = { contactName?: string; email?: string; phone?: string };

/** GET /api/customers (admin only): a family, derived from its orders. Same email address (ignoring case) = one family. */
interface Customer {
  id: number;                   // id of its latest order; moves on with a new order
  contactName: string;          // contact details of the latest order
  email: string;
  phone: string;
  otherNames: string[];         // other names used with this email address; [] = none
  orderIds: number[];           // latest first; erased orders are left out
  lastOrderAt: string;          // ISO time
}

/** GET /api/customers/:id */
interface CustomerDetail extends Customer { orders: OrderDetail[] }
```

### Endpoints

| Method | Path | Auth | Body | Response |
|---|---|---|---|---|
| POST | `/api/login` | – | `{ "role":"admin"\|"technieker", "email", "password" }` **or** `{ "role":"vrijwilliger", "code" }` | `Me` + sets cookie. 401 on bad creds; 429 `TOO_MANY_REQUESTS` when rate limited (10 tries / 15 min per IP, and 20 / 15 min per `email` for staff logins) |
| POST | `/api/logout` | any | – | `204` |
| GET | `/api/me` | any | – | `Me`, or **401** if not logged in |
| PUT | `/api/me` | any | `{ firstName, lastName }` (both required, trimmed) | `Me` |
| POST | `/api/me/photo` | any | multipart, field `image` (jpg/png/webp, ≤5MB) | `Me` (replaces `photo`, the old file is removed) |
| DELETE | `/api/me/photo` | any | – | `Me` with `photo: null` |
| PUT | `/api/me/email` | admin, technieker | `{ email, currentPassword }` | `Me` (email trimmed + lowercased). Wrong password → **400** `fields.currentPassword` (not 401); 409 if `email` is taken. Rate limited with `/api/me/password` (one shared limit: 10 tries / 15 min per IP, and 10 / 15 min per user; 429) |
| PUT | `/api/me/password` | admin, technieker | `{ currentPassword, newPassword }` (same rules as `AdminInput.password`) | `Me`. Wrong password → **400** `fields.currentPassword`. Logs out your other sessions, keeps this one. Rate limited (see above) |
| POST | `/api/password/forgot` | **public** | `{ email }` | **Always `204`** for a valid address, whether or not an account exists (400 `fields.email` if not an email). If an admin/technieker has that email (trimmed, lowercased) they get a mail "Wachtwoord opnieuw instellen" with `<FRONTEND_URL>/wachtwoord-herstellen?token=<64 hex>`, valid **1 hour**, single use; a new request replaces the previous link. Vrijwilligers (code login) have no reset. 429 after 5 requests / 15 min per IP, or 3 / hour per `email` |
| POST | `/api/password/reset` | **public** | `{ token, newPassword }` (`newPassword`: same rules as `AdminInput.password`) | `204`. Invalid, expired or used token → **400** `fields.token` "Deze link is ongeldig of verlopen. Vraag een nieuwe aan."; bad password → 400 `fields.newPassword`. On success the account is **logged out everywhere** (no cookie is set): send them to `/login`. Any other password change (`/api/me/password`, `PUT /api/admins/:id`) also voids outstanding links. 429 after 10 tries / 15 min per IP |
| GET | `/api/theme` | **public** | – | `Theme` (login page also needs it) |
| PUT | `/api/theme` | admin | `Theme` | `Theme` |
| GET | `/api/promises` | any logged-in | – | `{ texts: string[]; icon: string \| null }`: "Waarom kiezen voor de Buggytheek" on the product page, in order (the design texts until an admin saves); `icon` = URL of the admin's own SVG (versioned, `?v=`), null = built-in checkmark |
| PUT | `/api/promises` | admin | `string[]` | same as GET, texts trimmed. 1–6 texts of ≤ 200 chars; 400 with `fields["promises.<i>"]` for an empty/too long text, `fields.promises` for a wrong count |
| GET | `/api/promises/icon` | any logged-in | – | the SVG (`image/svg+xml`, CSP blocks scripts); 404 when none |
| PUT | `/api/promises/icon` | admin | `{ svg: string }` | same as GET `/api/promises`. 400 `fields.svg` when not an SVG document or over 50 kB |
| DELETE | `/api/promises/icon` | admin | – | same as GET `/api/promises`, `icon: null` |
| GET | `/api/settings` | any | – | `Settings` |
| GET | `/api/settings/below-minimum-price` | admin | – query `price` | `BelowMinimumBuggy[]` (buggies a new minimum would raise) |
| PUT | `/api/settings` | admin | `Settings` | `Settings` |
| GET | `/api/mail-templates` | admin | – | `MailTemplate[]` |
| PUT | `/api/mail-templates/:key` | admin | `MailTemplateInput` | `MailTemplate`. 400 with `fields.to` for an unknown recipient, `fields.subject`/`fields.body` when empty, too long or using an unknown placeholder |
| DELETE | `/api/mail-templates/:key` | admin | – | `MailTemplate` back on its default recipients and text |
| GET | `/api/dashboard` | admin, technieker | – | `DashboardStats` |
| GET | `/api/buggies` | any | – query below | `Buggy[]` |
| GET | `/api/buggies/:id` | any | – | `Buggy` |
| GET | `/api/buggies/:id/related` | any | – | `Buggy[]` (max 4, "Zie ook" / "Bekijk ook") |
| GET | `/api/buggies/:id/compatible` | any | – | `Buggy[]` ("Past met", only buggies the user may see) |
| GET | `/api/brands` | any | – | `Brand[]` (sorted by name) |
| POST | `/api/brands` | admin | `{ name, short? }` (short derived if missing) | `201` `Brand` (400 if it already exists) |
| PUT | `/api/brands/:id` | admin | `{ name, short? }` | `Brand` (also renames it on every buggy) |
| DELETE | `/api/brands/:id` | admin | – | `204` (409 while a buggy uses it) |
| GET | `/api/buggy-types` | any | – | `BuggyType[]` |
| POST | `/api/buggy-types` | admin | `{ name, prefix? }` (prefix = 2 letters, derived from the name if missing) | `201` `BuggyType` (400 if name or prefix taken) |
| PUT | `/api/buggy-types/:id` | admin | `{ name, prefix? }` | `BuggyType` (also renames it on every buggy; keeps the checklist) |
| PUT | `/api/buggy-types/:id/checklist` | admin | `{ subtitle, parts }` | `BuggyType`. subtitle 1–60 chars; parts 1–40, each 1–80 chars, no duplicates (case-insensitive). Errors in `fields.subtitle` / `fields.parts` |
| DELETE | `/api/buggy-types/:id` | admin | – | `204` (409 while a buggy uses it) |
| GET | `/api/buggy-categories` | any | – | `BuggyCategory[]` ("Type buggy", sorted by name) |
| POST | `/api/buggy-categories` | admin | `{ name }` (1–60 chars) | `201` `BuggyCategory` (400 if it already exists) |
| PUT | `/api/buggy-categories/:id` | admin | `{ name }` | `BuggyCategory` (same `key`) |
| DELETE | `/api/buggy-categories/:id` | admin | – | `204` (409 while a buggy uses it) |
| POST | `/api/buggies` | admin, technieker | `BuggyInput` (`status` ignored) | `201` `Buggy` in `intake`, repair + cleaning to do: passes the inspection in the werkplaats before it is beschikbaar |
| PUT | `/api/buggies/:id` | admin, technieker (price kept) | `BuggyInput` | `Buggy` |
| PATCH | `/api/buggies/:id/status` | admin, technieker | `{ status }` (beschikbaar, te_herstellen, in_reparatie) | `Buggy`. 409 while the buggy is in the rental/inspection/scrap flow. beschikbaar clears repair + cleaning and closes a returned rental |
| DELETE | `/api/buggies/:id` | admin | – | `204` |
| POST | `/api/buggies/:id/images` | admin, technieker | multipart, field `image` (jpg/png/webp, ≤5MB) | `Buggy` (updated `images`) |
| DELETE | `/api/buggies/:id/images/:index` | admin, technieker | – | `Buggy` |
| POST | `/api/orders` | vrijwilliger/admin | `OrderRequest` | `201` `Order`; every buggy becomes `gereserveerd`. Item errors are keyed `fields["items.<i>.<field>"]` (e.g. `items.0.startDate`); `fields.items` when the list is empty |
| GET | `/api/orders/:id` | admin | – | `OrderDetail`: everything we hold about one order and its family (GDPR art. 15). 404 for an unknown order |
| GET | `/api/orders/:id/export` | admin | – | the same JSON as a download: `Content-Disposition: attachment; filename=gegevens-bestelling-<id>.json` (that header is not readable from another origin) |
| PATCH | `/api/orders/:id` | admin | `OrderContactInput` | `OrderDetail`. Only the given fields change, trimmed, same rules as `POST /api/orders` (400 `fields.<name>`; 400 without any field). 409 once anonymised |
| DELETE | `/api/orders/:id/personal-data` | admin | – | `204`, also when already anonymised. Erases for good (GDPR art. 17): `contactName` becomes "Geanonimiseerd", `email` and `phone` become `""`, `anonymisedAt` is set. Rentals, prices and buggy history stay until the 24-month purge. 409 while a rental of the order is gereserveerd, klaar, opgehaald or terug. An anonymised order sends no mails |
| GET | `/api/customers` | admin | – | `Customer[]`, latest order first. Erased orders are left out; an order without an email is a family of its own |
| GET | `/api/customers/:id` | admin | – | `CustomerDetail`. Any order id of the family works (so no email in the URL). 404 for an unknown or erased order |
| GET | `/api/rentals` | admin, technieker | – query `status` (comma separated `RentalStatus`; default: gereserveerd, klaar, opgehaald, terug) | `StaffRental[]` (soonest start first) |
| PATCH | `/api/rentals/:id/status` | admin, technieker | `{ status }`: next step only (gereserveerd → klaar → opgehaald → terug); `geannuleerd` admin only, before pickup | `StaffRental`. 409 for any other step. opgehaald → buggy uitgeleend; terug → buggy te_inspecteren with repair + cleaning to do; geannuleerd → buggy beschikbaar |
| POST | `/api/buggies/:id/inspection` | admin, technieker | `{ needsRepair, needsCleaning, proposeScrap?, scrapReason? }` | `Buggy`: nothing → beschikbaar (rental afgerond); else te_herstellen; proposeScrap → af_te_schrijven (scrapReason required, max 500). 409 unless intake or te_inspecteren |
| PATCH | `/api/buggies/:id/maintenance` | admin, technieker | `{ repaired?: true, cleaned?: true }` | `Buggy`; both done → beschikbaar (rental afgerond). 409 unless te_herstellen/in_reparatie |
| POST | `/api/buggies/:id/scrap-proposal` | admin, technieker | `{ scrapReason }` (required, max 500) | `Buggy` (af_te_schrijven, `scrapReason` set), from intake/te_inspecteren/te_herstellen/in_reparatie |
| DELETE | `/api/buggies/:id/scrap-proposal` | admin | – | `Buggy` (back to `statusBeforeScrap`: intake, te_inspecteren or onderhoud; te_herstellen if unknown. `scrapReason` cleared) |
| POST | `/api/buggies/:id/scrap` | admin | – | `Buggy` (afgeschreven, `scrappedAt` set). 409 if gereserveerd/uitgeleend. Deleted 14 days later by a daily job, with its rentals |
| DELETE | `/api/buggies/:id/scrap` | admin | – | `Buggy` (undo, back to te_herstellen) |
| GET | `/api/volunteers` | admin | – | `Volunteer[]` |
| POST | `/api/volunteers` | admin | `VolunteerInput` | `201` `Volunteer` |
| PUT | `/api/volunteers/:id` | admin | `VolunteerInput` | `Volunteer` |
| DELETE | `/api/volunteers/:id` | admin | – | `204` |
| POST | `/api/volunteers/:id/photo` | admin | multipart, field `image` (jpg/png/webp, ≤5MB) | `Volunteer` (replaces `photo`) |
| GET | `/api/admins` | admin | – | `StaffAccount[]`: every admin and technieker, by role then name (account overview) |
| POST | `/api/admins` | admin | `AdminInput` | `201` `User`. 409 if `email` is taken |
| PUT | `/api/admins/:id` | admin | `StaffAccountInput` | `StaffAccount`. 404 unless admin/technieker; 409 for your own role or a taken `email`. A new password or role deletes that account's other sessions |
| DELETE | `/api/admins/:id` | admin | – | `204`. 404 unless admin/technieker; 409 for yourself. Sessions go with it; their rentals and orders keep `volunteer_id = NULL` |

**`GET /api/buggies` query params** (all optional, combinable):
`q` (search name, brand, model, code, intake ID, or `#id`) · `status` (`BuggyStatus`, repeatable) · `zone` · `all=true` (staff only: every status, for the admin buggy list; otherwise only `beschikbaar` is returned) · `isNew=true|false`.

> Filter labels "Aantal kinderen", "Leeftijd en gewicht", "Onderdeel" exist in Figma but have no data model yet → **TODO: decide with designers**. Until decided, frontend shows them disabled, backend ignores them.

### Product fiche (client request, December 2026)
How the buggy "productfiche" works. Read this before you touch buggies, brands or statuses.

- **Statuses: still 4 in the data, 3 on the public side.** `te_herstellen` and `in_reparatie` stay separate in the database, the API, the admin overview (`AdminBuggies`, `showRepairDetail`), the BuggyForm and the dashboard. The catalogue filter and the product page show both as one **"In herstel"** (`publicStatusLabels` in `Frontend/src/lib/labels.ts`). Volunteers never get repair buggies from the API anyway, so in practice only an admin sees "In herstel" in the catalogue.
- **Intake ID vs code** (client, 2026-12-10). Buggies are created in the system before they get a passport. `code` is generated by the backend on create and never changes: it is on the sticker and the passport, and a buggy that comes back from a rental is re-intaken under that same code. `intakeId` is typed in by hand and only matters for a newly donated buggy (its first intake). The passport prints `code`, not `intakeId`.
- **Brands are a managed list.** Table `brands`, seeded by migration `08-buggy-fiche` with the client's 19 brands plus every brand already used by a buggy. Admins manage it under "Overzicht Website" → "Merken", or with "+ Nieuw merk toevoegen…" in the BuggyForm brand dropdown.
  - `buggies.brand` is still the brand **name** (text), not an id.
  - A buggy's brand must be in the list (`400` "Onbekend merk"). Matching is case-insensitive, and the backend stores the list's spelling.
  - Renaming a brand renames it on every buggy that uses it.
  - A brand still used by a buggy cannot be deleted (`409`).
- **Buggy types are a managed list** too (`/api/buggy-types`), same rules as brands. They are also the options of the "Onderdeel" filter.
- **"Type buggy" is a managed list** (`/api/buggy-categories`, "Overzicht Website" → "Type buggy"), ticked per buggy in the BuggyForm, several at once. The filter works on `key`, which survives a rename. A key starting with `duo` counts as 2 children in "Aantal kinderen". "Bouw je buggy" keeps its own fixed 6 options (`Frontend/src/lib/byb.ts`) that point to the default keys.
- **"Past met" works both ways.** Saving A with `compatibleWith: [B]` also adds A to B's list, and taking B out removes A from B's list. Deleting a buggy removes it from every list. `GET /api/buggies/:id/compatible` returns only the buggies the current user may see.
- **Weight.** The form offers only 15 kg (± 3 jaar) and 22 kg (± 4 jaar). `maxWeightKg` is still a number, and any other stored value is shown as "Tot X kg".
- **Price per day.** `pricePerDay` is in euros and must be at least `settings.minimumPrice`; raising the minimum raises every buggy below it. The product page hides the price when it is 0.
- **Fixed text.** The product page always shows "Niet inbegrepen: accessoires en adapters".
- **Optional fields.** `intakeId` and `description` may be `""`. `model` is required (the BuggyForm's "Model" field fills both `name` and `model`). `color` and `seatType` may be `null` ("Niet van toepassing").
- **Breaking for old clients.** `POST`/`PUT /api/buggies` now require `type`, `compatibleWith` and `pricePerDay`. A request without them gets `400`.

### Mocking agreement
Until an endpoint is done, the frontend uses mock data **shaped exactly like the types above**. Backend: when you finish an endpoint, tick it in the table in `Frontend/TASKS.md` → "Endpoint status" too (or mention it in the PR).

> Dev test accounts (backend seed): admin = `ADMIN_EMAIL` + `ADMIN_PASSWORD` from `Backend/.env`; vrijwilliger code `075647` (Jan Allen), also `552013`, `381920`. The login page shows these in a hint box gated on `import.meta.env.DEV`. Mock mode (`VITE_USE_MOCKS`) has been removed now that every endpoint is live.

---

## Frontend tasks

### 0. Groundwork
- [x] `vite.config.ts`: add `server.proxy: { '/api': 'http://localhost:3000' }` (port = backend `PORT`).
- [x] `src/api/types.ts`: copy the **Shared types** above verbatim. These are the only types used for server data.
- [x] `src/api/client.ts`: one `api<T>(path, options)` wrapper. Always `credentials: "include"`, JSON in/out. On non-2xx, parse the contract error and throw `ApiError { status, code, message, fields }`. `204` → `undefined`.
- [x] `src/api/*.ts`: one typed function per endpoint (`getBuggies(filters)`, `createBuggy(input)`, `login(...)`, …). Pages never call `fetch` directly.
- [x] `src/api/mock/`: mock implementations with the same signatures, switched by `VITE_USE_MOCKS=true`. This lets you build every screen before the backend is ready. Remove each mock once its endpoint is live.
- [x] Form helper: show `error.fields[name]` under the matching input, and `error.message` as a general message.
- [x] Roles: `App.tsx` `ROLE_HOME` currently uses `arlette` / `babbytheek`. Change to the contract roles: `admin → /admin`, `vrijwilliger → /catalogus`.
- [x] `AuthContext.login` currently sends `{ email, password }`. Change it to the contract body: `{ role: "admin", name, password }` or `{ role: "vrijwilliger", code }`.
- [x] `ThemeProvider`: `/api/theme` returns camelCase `Theme` keys. Map them to the CSS variables in `css/consts/colours.css`, e.g. `background1 → --bg-light`, `accent1 → --accent-pink`, `textOnButton → --button-txt`. Agree on the mapping in a comment in `ThemeProvider`.
- [x] Route guard `<RequireRole role="admin">` that redirects to `/login` when the user is not logged in or has the wrong role.

### 1. Shared components (from Figma components)
- [x] `Navbar` ("Navbar logged in"): logo, `Zoeken` search input (navigates to the catalogue with `?q=`), user's `firstName`, `Log out`. Extend the existing `Header`.
- [x] `Button`: already partly done in `css/buttons.css`. Add the primary and secondary/outline variants ("Annuleren").
- [x] `BackButton` ("Back Btn"): arrow plus label ("Terug" / "Teruggaan").
- [x] `BuggyCard`: image, name, brand, button, badge "Pre-Loved" or "Nieuw!" (from `isNew`). One component with a variant, not two (Figma has `BuggyCard` + `BuggyCardNieuw`).
- [x] `BuggyCardAdmin` ("BuggyCardAdm"): name, brand, Status, Zone, Max Gewicht, Max Uitleentijd, edit button.
- [x] `VolunteerCard` ("Vrijwilliger"): photo, Naam, Achternaam, Gemeente, edit + delete.
- [x] `FilterPanel` ("filters"): Beschikbaarheid, Aantal kinderen, Leeftijd en gewicht, Onderdeel, "Uitgeleende buggy's tonen?" toggle, "Meer filters". Filter state lives in the URL search params. Show only the filters the contract supports; keep the rest disabled (see contract TODO).
- [x] `ImageAlbum` ("Album V2"): shows `images`, upload button, delete per image. Empty state = the frame without the image.
- [x] `CtaBanner` ("Group 136" / "Klaar voor het volgende avontuur? – Klik hier").
- [x] Helper `formatRentalMonths(12) → "Tot 1 jaar"`.

### 2. Vrijwilliger flow (section "Flow Vrijwilliger (Post-Pitch)" + "feedback maaike")
Where the two sections differ, use **"Flow Vrijwilliger feedback maaike"** (newest). Ask the designer if unsure.

| Route | Screen | Figma | API |
|---|---|---|---|
| `/login` | Login, Vrijwilliger tab: code input | 208:12939 | `POST /api/login` |
| `/catalogus` | Catalogue: CTA banner, "Kiesmoeite?", filters, grid of BuggyCards | 333:15003, 302:15540 | `GET /api/buggies` |
| `/catalogus` with filter open | Filter states 1–3 | 208:12805, 208:12842, 214:18757 | query params |
| `/buggy/:id` | ProductPageForm: details, "Zie ook", rental form (Contactnaam, E-mail, Telefoonnummer, Gewenste Startdatum), buffer warning "Opgelet: … 15 dagen …" | 333:15689 | `GET /api/buggies/:id`, `/related`, `GET /api/settings` |
| `/winkelwagen` | Cart ("mijn lijst"): buggies with start date + period, Overzicht, contact details, "Reservering plaatsen" | – | `POST /api/orders` |
| `/winkelwagen/bevestiging` | "Hoera!!!" after the order, or the error that stopped it | – | – |

- [x] Login page vrijwilliger tab (the existing `LoginPage` already has the segmented control).
- [x] Catalogue page (`pages/Catalog`): CTA banner, Byb ("Kiesmoeite?", removed December 2026: unused and loaded a third-party image), FilterPanel with URL state, grid of BuggyCards.
- [x] Product page + rental form. Date input `min = today + settings.bufferDays`. Show "Huidige Buffer: {n} dagen". Show success state after submit. Show server field errors.
- [x] Redesign (December 2026): "Huurperiode" calendar (buffer days shaded, only start dates from today + bufferDays), number of months up to `maxRentalMonths`, "Toevoegen aan mijn lijst" / "Reserveer Nu" add to the cart (no customer details on the product page; Contactnaam, E-mail and Telefoonnummer are asked once on the cart page and required to place the reservation) (`context/CartContext`, localStorage per user, wiped on logout). Header cart icon with a count (empty, 1–10, "+10"). Cart page and order result page.

### 3. Admin flow (section "Flow Admin (Post-Pitch)" + "admin, Kiara changes")
Ask the designer which AdminDashboard variant is final. The "Kiara changes" one (cards Vrijwilligers / Buggy's / Website + separate "Overzicht Website" page) looks newest.

| Route | Screen | Figma | API |
|---|---|---|---|
| `/login` | Login, "Medewerker" tab (admin and technieker, email + wachtwoord) / "Vrijwilliger" tab (code) | 208:14908 | `POST /api/login` |
| `/admin` | Dashboard: "Welkom, {firstName}", card Werkplaats (what is waiting), Accounts per role (admin) or Buggy's (technieker), status tiles | 328:13287 (+ 328:14333/14347/14348), alt 208:15041 | `GET /api/dashboard` |
| `/admin/website` | Overzicht Website: Buffer periode, Minimum prijs, Kleuren (7 colours), Merken (brand list) | 331:14812 (Merken: no frame) | `GET/PUT /api/settings`, `GET/PUT /api/theme`, `/api/brands` |
| `/admin/buggies` | Overzicht Buggy's: BuggyCardAdm grid, Admin Panel (filters + Globale Instellingen: buffer days), "Nieuwe buggy toevoegen" | 208:15202 | `GET /api/buggies`, `PUT /api/settings` |
| `/admin/buggies/nieuw` | Add Buggy: Intake ID, Naam, Type, Merk (managed dropdown), Model, Kleur, Type zitje, Gewicht (15/22), Beschikbaarheid, Zone, Max. Huurtijd, Prijs per dag, Past met, Omschrijving, album | 208:14831 (no img) / 239:17473 (img) | `POST /api/buggies` then `POST /api/buggies/:id/images` |
| `/admin/buggies/:id` | EditBuggy: same form prefilled + "Buggy ID", "Paspoort Openen" | 208:14955 / 225:16779 | `GET`/`PUT`/`DELETE /api/buggies/:id`, images |
| `/admin/buggies/:id/paspoort` | Buggy paspoort: inspection sheet for the buggy's type (A4), "Printen" button prints only the sheet | – (client sheets, December 2026) | `GET /api/buggies/:id` |
| `/admin/werkplaats` | Werkplaats (admin, technieker): tabs Reservaties, Klaar om op te halen, Uitgeleend, Inspectie, Onderhoud, Buiten gebruik, Afgeschreven (admin) | – (no Figma frame) | `/api/rentals`, `/api/buggies/:id/inspection`, `/maintenance`, `/scrap-proposal`, `/scrap` |
| `/admin/vrijwilligers` | Overzicht Accounts (admin only: the list holds login codes): Vrijwilligers, Admins, Techniekers | 208:15091 | `GET /api/volunteers`, `DELETE /api/volunteers/:id`, `GET /api/admins` |
| `/admin/vrijwilligers/nieuw` | Account aanmaken (dialog over the overview; Admin/Vrijwilliger switch, the Admin form has no Figma frame yet) | 208:15108 | `POST /api/volunteers` (+ `/photo`), `POST /api/admins` |
| `/admin/vrijwilligers/:id` | Account aanpassen (filled dialog) | 208:15153 | `PUT /api/volunteers/:id` (+ `/photo`) |

- [x] Admin login tab: currently sends `email`. Rename the state to `name` (label is "Naam").
- [x] Dashboard.
- [x] Website settings + live colour pickers. After saving, refetch the theme so the page updates immediately.
- [x] Overzicht Website layout (December 2026): side menu with a link to every block (a sticky row of links under 900px), a subtle divider under each block, "i" tooltips (`components/InfoTip`, `FormField` `hint`) on every setting and colour. The colours got names after what they colour ("Paginakleur", "Knoppen en accenten", …); the theme keys are unchanged. Merken: wider afkorting field, and a taken or wrong-length afkorting is flagged while typing ("al in gebruik bij …"). Kenmerken: the add form comes first in every category.
- [ ] **Designer:** no Figma frame for the side menu, tooltips or the new colour names.
- [x] Buggy overview + admin panel.
- [x] One `BuggyForm` component for add and edit. Images can only be uploaded after the buggy exists, so on "add": create first, then upload, then go to the edit page.
- [x] ~~"Paspoort Printen" → `window.open('/api/buggies/:id/passport')`.~~ Replaced: "Paspoort Openen" (edit form + overview card) goes to `/admin/buggies/:id/paspoort`, the per-type inspection sheet (checklists in `lib/passport.ts`). `getBuggyPassportUrl` was removed.
- [ ] Passport follow-ups: see "Open issues (passport)" below.
- [x] Volunteer overview + one `AccountForm` for create and edit (the two "Account aanmaken" frames are the empty and filled states). Show the generated code after creation.
- [x] "Annuleren" → confirm when the form is dirty, then go back.
- [x] Werkplaats (`pages/Workshop`): rentals move one step at a time; inspection starts with repair and cleaning ticked ("not done"); a technieker proposes scrapping, an admin confirms, rejects or undoes it. The buggy form only offers beschikbaar / te herstellen / in reparatie; other statuses link to the werkplaats.
- [x] Technieker: no catalogue, cart or volunteers routes; the price field is hidden (the backend leaves `pricePerDay` and `minimumPrice` out).
- [x] `/admin/vrijwilligers` is "Overzicht Accounts" (admin only): Vrijwilligers (add, edit, delete), Admins and Techniekers (read-only, `GET /api/admins`), so the dashboard's "Alle accounts" link shows every account. A filter (Alle / Vrijwilligers / Admins / Techniekers, `?rol=`) shows one role; the dashboard's role names link to it, and the add/edit dialogs keep it ("Account aanmaken" preselects that role). Removed: `VolunteerCard`'s read-only `editable` mode (techniekers no longer see volunteers).
- [x] Editing or deleting admin and technieker accounts: pencil opens `/admin/vrijwilligers/medewerker/:id` (`pages/StaffEdit`, `AccountForm` with `staff`): name, email, role (not your own), new password (optional). Delete on every staff row except your own.
- [ ] No Figma frame for the Werkplaats yet: ask the designer.

### 4. Polish
- [ ] Loading and empty states for every list ("Nog geen buggy's").
- [x] Use the `ErrorBoundary` per route (already done for existing routes).
- [x] Customer-friendly error page (`components/ErrorPage`): 404, no access, no connection, crash. Shows fixed Dutch copy only; `lib/errors.ts` `errorMessage()` passes through 4xx contract messages and hides everything else (5xx, browser errors). Network failures throw `NetworkError` from `api/client.ts`.
- [ ] Responsive check: the volunteer flow is probably used on a tablet. Ask the designers.
- [ ] Accessibility: labels on all inputs, alt text on buggy images.

### 5. Feedback web 12/12 (Figma page "design", section "feedbaCK WEB 12/12", 598:15526)
Comments by Kiara on screenshots of the live site, 2026-12-13. The image node is given per item; open the comment in Figma for its exact pin. 🔗 = needs backend work too (see "12. Feedback web 12/12" in `Backend/TASKS.md`).

**Dashboard (image 25, 598:15528)**
- [x] Intro copy: "Hieronder vindt u een overzicht van alles" + line break + "wat u moet weten als admin."
- [x] Minimum price banner copy: "De huidige minimumprijs is €15,60. Is deze nog actueel?" with buttons "Ja" and "Nee, pas aan".
- [x] Banners/cards: designer doesn't like the design; make them less rectangular, more square and condensed.
- [x] Werkplaats card: "In inspectie" → "Inspectie".
- [x] Instellingen card: "Minimumprijs/dag" → "Minimumprijs per dag", "Buffer" → "Verhuur buffer".
- [x] Accounts card (copy only): "Techniekers" → "Medewerkers Arlette", "Vrijwilligers" → "Vrijwilligers Babytheek".
- [x] 🔗 "Buggy met ontbrekende info": model must always be required, so this case can't happen. BuggyForm: make Model a required field.

**Werkplaats**
- [x] Intake tab (image 26, 599:15531): unclear how buggies get here ("Intake is enkel na donatie?"). Explain it in the empty state / subtitle, or link to "Nieuwe buggy toevoegen". Done in the empty state; **designer:** a permanent line above the tab content needs a mockup.
- [x] Buggy link in a werkplaats row (image 27/28, 599:15539): opening the buggy and pressing "Terug" must return to the werkplaats (same tab), not elsewhere.
- [x] Search bar (image 29, 600:15541): border in the dark colour (#2F3130), text too; the clear cross is our own, pink (was the browser's blue one).
- [x] Uitgeleend tab (image 30, 600:15545): mark a rental "Te laat" when today is past its end date. Already built ("Te laat terug", from `endDate`); the screenshot's rentals weren't late yet.
- [x] Onderhoud tab (image 31, 600:15548): when only "Kuisen" is to do, it still shows "Te herstellen" under it. Drop that line.
- [x] "Buiten gebruik stellen" dialog (image 32, 600:15551): fine for a technieker (propose). For an admin it should be the direct "Buiten gebruik" action, not a proposal. Done: the admin's button says "Buiten gebruik stellen" instead of "Voorstellen"; the buggy lands in Buiten gebruik as before.
- [x] 🔗 Buiten gebruik tab (image 33, 600:15554): "Houden, terug naar onderhoud" is wrong when the buggy came from inspectie. Label it after where it goes back to.
- [x] Onderhoud tab (image 34, 600:15557): option to see how many buggies are in circulation / beschikbaar. Two werkplaats tabs: "Beschikbaar" and "In omloop" (every status but buiten gebruik/afgeschreven).
- [ ] **Open question (Kiara asks @J G):** search bar on the Onderhoud tab too? (image 35, 600:15560)

**Overzicht accounts (image 36–37, 600:15563 / 600:15566)**
- [x] Filter tabs (copy only): "Technieker" → "Medewerker", "Vrijwilliger" → "Babytheek".
- [x] Account dialog, "Soort account" (copy only): "Technieker" → "Medewerker".
- [x] 🔗 Hide the "Code" field: the code is always generated, for consistency.
- [x] 🔗 Babytheek dropdown only shows "Geen": every babytheek must be listed and selectable, and managing them stays under Overzicht Website → Babytheken. Done: required, "Geen" removed; with no babytheken the dialog links to that section (the empty list on the live site means none were added there yet).

**Overzicht website (image 38–44)**
- [x] Side menu (image 38, 600:15569): remove the indent, line it up with "Instellingen".
- [x] Side menu (image 44, 600:15587): put the "Terug" button in the (sticky) side menu list, so it stays reachable while scrolling.
- [x] Types (image 39, 600:15572): 🔗 afkorting (prefix) can optionally be filled in when adding a type.
- [x] Types (image 39): confirm dialog/warning before "Verwijderen". A type or brand still in use now explains why it can't go instead of a greyed-out button.
- [x] Checklist paspoort (image 39): padding back (own beige block now) (block sits tight against the type cards). Kiara also wrote "onduidelijk @J G" here: unclear what is meant, ask Kiara.
- [x] Checklist paspoort (image 40, 600:15575): check the spacing between "Toevoegen" and "Opslaan/Annuleren".
- [x] 🔗 Kenmerken (image 41, 600:15578): remove the whole section; kenmerken go away everywhere on the website (BuggyForm, product page, catalogue filter, FeatureManager). The needs wizard becomes **Build your buggy (BYB)**, designed in Figma section "byb" (333:14962): pick one or more buggy types, "Toon mijn keuzes", then results per type + "Bekijk ook". It is an extension of the catalogue filters (sets the type filter), so `/api/match` goes.
- [x] "Wijzigingen negeren" button (image 42, 600:15581): needs a background colour (beige).
- [ ] Image 43 (600:15584): Kiara checks it later against Notion. Nothing to do yet.

**Overzicht buggy's (image 45, 600:15590)**
- [x] Use "Onderhoud" (as in the werkplaats) for the repair statuses in the tiles and the status dropdown.

### Endpoint status (backend ticks when live; frontend removes the mock)
- [x] auth (`/login`, `/logout`, `/me`)
- [x] theme
- [x] settings
- [x] dashboard
- [x] buggies CRUD + filters
- [x] buggy images
- [x] passport
- [x] rentals
- [x] orders (cart)
- [x] volunteers (+ photo)
- [x] admins (create)
- [x] brands (CRUD)
- [x] buggy compatible ("Past met")

### Open issues (accounts)
- [ ] **Designer:** the Admin account form has no Figma frame; it reuses the vrijwilliger dialog.
- [ ] **Designer:** the edit frame (208:15153) says "Account Toevoegen"; the app says "Opslaan".
- [ ] **Decide:** Gemeente is optional, because existing accounts have none. (Existing volunteers without a babytheek must get one on their next edit.)
- [x] Admins and techniekers can be edited and deleted (`PUT`/`DELETE /api/admins/:id`).
- [ ] No component tests: a failed photo upload in `AccountForm` is untested.
- [x] `npm run build` failed when npm's script shell is PowerShell 5 (`&&`). Fixed: `prebuild` runs `tsc -b`, `build` runs `vite build`.
- [x] Dead code removed (December 2026): `CtaBanner`, `--bg-blue`, `public/assets/` `Header1.svg`, `full_logo.svg`, `VrijwilligerIcon.png`. (`Header2.svg` was already gone.)
- Unused in the UI (December 2026): `days` from `rentalPrice()` in `lib/rental.ts`. The cart's Overzicht used to show "€x × n dagen" and now shows only the total per item. It is kept because the backend formula is still to come (see Backend/TASKS.md).
- Removed (December 2026): the inline pink buggy and confetti SVG in `pages/OrderResultPage` (and its `celebrate` prop). The page now shows `public/assets/confirmationBuggy.svg`, a copy of `loginBuggy.svg` with a pink buggy and coloured confetti. Its colours are fixed in the file, so unlike the old drawing it does not follow the admin's theme. The confetti is part of the image, so the error page ("Oeps…") shows it too; before, it was hidden there.

- Removed (December 2026), error page: the catch-all route no longer redirects unknown URLs to `/`; it shows the 404 page inside the header/footer. `ErrorBoundary`'s `label` prop (and the label argument of `page()` in `App.tsx`) is gone: the crash page no longer names the screen or shows `error.message`. `ProductPage`, `BuggyEdit` and `BuggyPassport` show the full error page instead of their one-line error text, so their `.message` style is now only used for the loading line. `VolunteerEdit` still redirects to the overview for an unknown id (it is a dialog).
- [x] Error page illustration: `public/assets/errorBuggy.svg`, a copy of `confirmationBuggy.svg` whose confetti pieces are loosely rearranged into a leaning, wobbly question mark with a few strays flying off (no clip path). Colours are fixed in the file, like the original, so it does not follow the admin's theme. The order "Oeps…" page still shows the confetti version. **Designer:** check the drawing.
- Removed from the contract (December 2026 sync with `Backend/TASKS.md`): the `includeLent` query param (backend ignores it; use `all=true`), admin login by `name` (it is `email` now), `AdminInput.name`, and "the passport also prints the intake ID".
- [ ] `pages/OrderResultPage` `Failure` duplicates the error page layout. Kept on purpose for now: it shows the 4xx reason (e.g. a buggy no longer available) and its own buttons, while `ErrorPage` forbids technical detail. Merging needs `ErrorPage` props for a detail line, actions and illustration.

### Open issues (product fiche)
Only the product page (as a volunteer) has been checked in the browser. The admin screens have only passed the type-check and lint.

**Needs testing (manual, as admin)**
- [ ] BuggyForm **add**: fill in every field and save → the edit page shows the same values, and the generated code appears.
- [ ] BuggyForm **edit**: set "past met" on A with B → B's edit page has A ticked. Untick it → it's gone from B too.
- [ ] BuggyForm "+ Nieuw merk toevoegen…": add a brand (and a duplicate → error under the field), then cancel back to the dropdown.
- [ ] Merken (Overzicht Website): add, rename (check a buggy of that brand updates), delete an unused brand. "Verwijderen" is disabled for a brand in use.
- [ ] Catalogue as admin: one "In herstel" filter, whose count covers both repair statuses. `/admin/buggies` still lists both separately.
- [ ] Product page: a buggy with every field filled (price, colour, zitje, description with line breaks, "past met" links), and one with only the minimum.
- [ ] Mobile/tablet layout of the longer BuggyForm and the "past met" checklist.

**Bugs / small gaps**
- [x] The active-filter badge counted "In herstel" as 2. `countActiveFilters(filters, labels)` now counts status options.
- [ ] A brand added from the BuggyForm stays in the list even if the buggy is cancelled.
- [x] After saving, `BuggyEdit` reloads `allBuggies` (`onSaved`), so the other buggies' "past met" lists are fresh.
- [x] The "past met" checklist has a search (name, brand, model, code, intake ID; `matchesBuggyText` in `lib/search.ts`). Ticked buggies stay visible.

**Ask the client / designer**
- [ ] **Client:** what does "must have" in the fiche list mean? Only "niet inbegrepen: accessoires en adapters" is built (fixed text on the product page).
- [ ] **Client:** "Type zitje" is shown for every buggy type. Hide it for draagmand/onderstel?
- [ ] **Client:** should the catalogue filter on type, merk or kleur? There are no filters for them yet.
- [ ] **Designer:** there are no Figma frames for the new form fields, the Merken section or the product page specs.

**Found in the December 2026 review**
- [x] BuggyForm has an Intake ID input (optional, first intake of a donation).
- [x] Type manager and brand `short`: "Overzicht Website" has "Merken" (name + afkorting) and "Types" (name, prefix shown), both on the shared `pages/AdminWebsite/NamedListManager`. BuggyForm takes its types from `GET /api/buggy-types`. `renameBrand` was renamed to `updateBrand(id, name, short?)`.
- [x] ImageAlbum's upload button: `aria-label="Afbeelding toevoegen"`, icon `alt=""`.
- [x] BrandManager loading + empty state. (CatalogData, the technieker's read-only page, was removed.)
- [x] `includeLent` removed from `api/buggies.ts`, `lib/filters.ts` and the commented FilterPanel toggle (backend ignored it).

**Tests**
- [ ] No component tests for `BuggyForm`, `NamedListManager` or `AccountForm` (needs `@testing-library/react` + jsdom). The "In herstel" count is unit-tested (`lib/filters.test.ts`), and `src/api/endpoints.test.ts` pins url, method and body of the brand, type and staff-account endpoints.
- [ ] After an admin edits their own name, the header still shows the old name until reload (`AuthContext` user is not refreshed).

### Open issues (passport)
The passport is the inspection sheet for a buggy that comes back from a rental (`pages/BuggyPassport`, checklists in `lib/passport.ts`, route `/admin/buggies/:id/paspoort`), added December 2026 on `f/buggy-passport-checklist`. Checked in the browser as admin: all four types, the print-only view (print rules applied on screen) and the "Paspoort Openen" links.

> **Linked issues:** these go together with "11. Open issues (passport)" in `Backend/TASKS.md`. Items marked 🔗 need work on both sides; agree on the approach before starting either half.

**Ask the client / designer**
- [x] 🔗 **Client (answered 2026-12-10):** the sheet shows `code`. Buggies are created before they get a passport, and a buggy back from a rental is re-intaken under the same code; only a new donation gets a new ID. No intake ID on the sheet. Contract "Intake ID vs code" fixed in both files.
- [ ] 🔗 **Client:** "Vrijwilliger" and "Datum" are blank, to fill in by hand. Should they be prefilled (the volunteer of the last rental, today's date or the return date)? Prefilling needs a backend endpoint (see Backend).
- [ ] **Client:** sheets for "Draagmand + onderstel", "Zitje + onderstel" and the duobuggies (the "Type buggy" filter, `buggy_categories`). They are ticked per buggy but are not buggy types; if they become types, they need their own checklist (a duobuggy has two seats or baskets).
- [ ] **Designer:** the button is now "Paspoort Openen"; Figma (208:14955 / 225:16779) still says "Paspoort Printen". There is no Figma frame for the passport page itself.

**Code**
- [x] 🔗 Checklists live in the backend since December 2026 (`buggy_types.checklist_subtitle` / `checklist_parts`). Admins edit them under Overzicht Website → Types → "Checklist paspoort"; the passport page reads them from `GET /api/buggy-types`. Removed: the hardcoded `PASSPORT_SHEETS` map in `lib/passport.ts` (the 4 client sheets are now the migration's seed).
- [x] `BuggyType` in `api/types.ts` is now `string` (contract `BuggyTypeName`); labels go through `typeLabel()`. Was: the closed union `"plooibuggy" | "onderstel" | "draagmand" | "zitje"`, while the contract says `BuggyTypeName = string`. The passport copes with any string; other screens (`typeLabels`) do not. Screens that only show a type use `typeLabel()` (capitalised fallback) since December 2026, so the product page no longer crashes on an unknown type; BuggyForm's type list is still `typeLabels`.
- [ ] The print view hides everything but the sheet with `:has()` (Chrome 105+, Safari 15.4+, Firefox 121+). Older browsers print the whole page. Test the real print dialog in the browsers the volunteers use.
- [ ] 🔗 Paper only: the results are not stored. If the client wants a digital record (grade per part, "Algemene staat", remarks), the checkboxes become inputs and the backend needs a table + endpoint.

**Tests**
- [x] `lib/passport.test.ts`: the sheet helper (case-insensitive match, fallbacks). Backend: `test/passport-checklists.test.js`.
- [ ] No component test for `BuggyPassport` (loading/error state, print button).

### Before 1.0.0 goes live
- [ ] **Deploy clears the wrong folder.** `.github/workflows/deploy.yml` empties `/www` but uploads to `~/www/`.
- [ ] Deploy the backend before merging into `main`: that merge deploys the frontend automatically.

### Open issues (GDPR / AVG)
Code review from December 2026. Some items need backend work; they are listed here so everything is in one place.

**What the app stores about people**
| Who | Data | Where |
|---|---|---|
| Families (rental) | name, email, phone, start date, end date, buggy, price | `rentals` + `orders` tables; the volunteer's browser keeps the cart (contact details included) in localStorage until the order is placed or they log out |
| Volunteers | first and last name, municipality, babytheek, photo (optional), 6-digit login code (readable by admins) | `users` table + uploads folder |
| Admins and techniekers | first and last name, email, password hash, photo (optional) | `users` table + uploads folder |
| Admins and techniekers who forgot their password | hashed reset token + expiry (1 hour); the link itself is only in the email | `password_resets` table |
| Everyone who logs in | session id + expiry | `sessions` table, `sid` cookie |
| Everyone who logs in | view preferences, no personal data: catalogue filters, list or grid view (admin buggies page) | browser only: sessionStorage (filters), localStorage (view) |

Good already: no analytics or tracking, and the only cookie is the httpOnly login cookie (`sameSite=lax`, `secure` in production). The cart in localStorage is also strictly necessary. No cookie banner is needed.

Decision (December 2026), cookie banner, cookie policy and Terms of Service:
- **Cookie banner: no.** `sid` and the localStorage cart are strictly necessary, so they are exempt from consent (ePrivacy art. 5(3), WEC art. 129).
- **Separate cookie policy: no.** The section "Cookies, lokale opslag en tracking" on `/privacy` covers both, including the 7-day lifetime and when they are cleared.
- **Terms of Service: no.** Nothing is sold, and there are no public accounts or user content.
- Written loan terms for families (deposit, damage, late returns) would be the client's own document, not website terms.
- If analytics, embeds or any remote asset are ever added, `noThirdParty.test.ts` fails. Decide again then whether a banner is needed.

Correction (December 2026): this used to say there were no third-party fonts, but `css/typo.css` loaded DM Sans from `fonts.googleapis.com`, sending every visitor's IP to Google. Fixed: DM Sans is now bundled from `@fontsource-variable/dm-sans`; the unused "Google Sans Flex" import is gone. `src/lib/noThirdParty.test.ts` fails if an external host appears in the source again.

**High priority**
- [x] **No privacy notice.** Done December 2026: public `/privacy` page (`pages/PrivacyPage`), linked from the footer on every page (login included) and from the cart form. Details the client still has to give live in `lib/organisation.ts` and show as "nog in te vullen" on the page until then. Original issue: `RentalForm` collects name, email and phone without saying who stores it, why, how long, or what rights people have (art. 13). There is no `/privacy` page. Volunteers fill the form in for families, so the families also need the information some other way (text the volunteer shows them, or a leaflet).
- [x] **Rental data can't be managed.** Done December 2026: an admin opens an order from the Werkplaats ("Bestelling #…" in every rental row; returned, finished and cancelled ones are in the admin-only tab Historiek) at `/admin/bestellingen/:id` and can view, download, correct or erase the family's contact details (`/api/orders/:id`, migrations SQLite 30 / MySQL 18). Erasing replaces name, email and phone, keeps the rentals, and waits until every rental is afgerond or geannuleerd. Not covered: mails already sent, server logs and backups. Finished rentals are still deleted 24 months after the return (`purgeOldRentals`, daily). Still true: deleting a buggy also cascade-deletes its rentals, without anyone noticing. Original issue: there was no endpoint to view, export, correct or delete them, so we couldn't answer an access or deletion request (art. 15–17).
- [ ] **Exported files are outside the app's control.** The Excel export of a family (`/admin/gezinnen`) and the JSON of an order stay on the admin's computer: erasing an order or the 24-month purge doesn't reach them. Agree that admins delete the file once the request is answered.
- [x] ~~**Volunteer photos are public.**~~ `/api/uploads` is now mounted after `loadUser`, behind `requireAuth` + `canSeeUpload` (`Backend/src/routes/index.js:23`).
- [ ] 🔗 **Weak volunteer login.** A 6-digit code is the only credential (1 million possibilities). The rate limit is 10 attempts per IP per 15 minutes. With `TRUST_PROXY` set on the server, that is the visitor's own IP instead of the proxy's, so users no longer get locked out together. An attacker with many IPs still isn't stopped: a code has no account to count by (art. 32). The fix is in the backend: see "Volunteer login has no limit across IPs" and the IPv6 item in "13. Security improvements (open)" in `Backend/TASKS.md`.

**Medium priority**
- [x] **Risk accepted (December 2026):** admins see every volunteer's login code in plain text (`serializeVolunteer`, volunteer list). The code works like a password, but volunteers have no access to anything confidential. Checked against the backend routes: a volunteer can read the lendable buggies, brands, types, settings and their own name and photo, and can place orders, but can't read orders, rentals, families' details or other accounts. Decide again if volunteers ever get access to more.
- [x] ~~Expired sessions are never deleted, and the dashboard's "used" count reads them.~~ Done December 2026: `purgeExpiredSessions` runs at startup and then daily (`Backend/src/server.js`), and the dashboard counts accounts per role instead of "used".
- [ ] 🔗 **No security headers.** `public/.htaccess` only sends `X-Robots-Tag`. Another site can show the app in a frame and trick someone into clicking, and nothing limits what an injected script could load or send. Fix, in `public/.htaccess`: `Content-Security-Policy` (with `frame-ancestors 'none'`), `Strict-Transport-Security`, `X-Content-Type-Options: nosniff` and `Referrer-Policy`. The CSP must allow the API host (`VITE_API_URL`) in `connect-src` and `img-src`, and `blob:` in `img-src` for the photo previews. Try it first as `Content-Security-Policy-Report-Only`. `.htaccess` only works on Apache. The API and uploads need their own headers (helmet): see "13. Security improvements (open)" in `Backend/TASKS.md`.
- [ ] **The cart can outlive the session** (`context/CartContext`). It is only emptied after an order and on logout. If the session has expired (7 days) and the page is reloaded, nobody is logged in and nothing is wiped: the family's name, email and phone stay in localStorage, readable on a shared computer, until that volunteer logs in again and then out or places the order. The privacy page only promises the normal case. Fix: when `/api/me` answers 401, remove every `arlette-cart-*` key, or at least the contact details (not on a network error).
- [ ] No data export for volunteers (art. 15/20). Deleting a volunteer works correctly: user, sessions and photo are removed, and their rentals keep `volunteer_id = NULL`.

**Minor**
- [x] ~~`Byb` loads an image from `placehold.co`, which sends visitors' IPs to a third party. Replace it, or remove `Byb` (it is on the dead-code list above).~~ Removed `Byb`.
- [ ] `Frontend/.env.production` is committed. It is fine now (only the public API URL), but never put secrets in it. (`Frontend/.env` is no longer tracked: it is local only, `.env.example` is the template.)
- [ ] The database and uploads are not encrypted. Check that the hosting disk is.
- [ ] 🔗 The reset token stays in the URL (`pages/ResetPasswordPage`). It only leaves the address bar after a successful reset, so after a failed one it is still there and in the browser history. Opening the link also puts it in the host's access log. Whoever reads either within the hour, before the link is used, can set the password. Fix: put the token after a `#` in the mailed link (`Backend/src/controllers/passwordReset.js`, plus the contract), because a browser never sends that part to the server, and remove it from the URL as soon as the page has read it.
- [ ] Cosmetic: the password length is checked with spaces at the start and end included (`lib/password.ts`), while the backend leaves them out (`Backend/src/utils/password.js`). A password that is only long enough because of those spaces passes the form and then gets the backend's error under the field. Fix: use `newPassword.trim().length` here too.
- [ ] `pnpm audit`: moderate findings remain in `glob` 7 and `css-what` 6, which only come in through `pa11y-ci` (dev only, never in the build). The fixes need major jumps (`glob` above 14.0.5, `css-what` 8.1) that `pa11y-ci` 5 does not ask for. Fix: update `pa11y-ci` once a version uses them; don't force them with `overrides` without running `pnpm a11y`.

**Ask the client (not code)**
- [ ] Roles: Arlette is most likely the controller and the host (`arch-box.net`) a processor, so a data processing agreement is needed (art. 28).
- [ ] Register of processing activities (art. 30) and the legal basis for rentals (probably legitimate interest, or performing the loan agreement).
- [ ] Retention period for rentals, e.g. delete N months after the buggy is returned.
- [ ] Procedure for a data breach (art. 33).
- [ ] Organisation details for the footer and privacy page (`Frontend/src/lib/organisation.ts`): legal form, registered office, ondernemingsnummer and RPR (required on a legal person's website, WVV art. 2:20), contact email for privacy requests, name of the host. Until filled in, the privacy page shows yellow "nog in te vullen" marks.
- [ ] Confirm the legal basis on the privacy page (we wrote art. 6.1.b for rentals, 6.1.f for accounts) and the retention period.
- [ ] Do families need a printed version of the privacy notice? Volunteers fill in the form for them; right now the cart only tells the volunteer to inform the family and links to `/privacy`.
- [x] Mails (December 2026): nodemailer over SMTP (Combell mailprotect, same processor as the host). The confirmation page promises the mail again and the privacy page says who gets which mail. Babytheken are managed under "E-mails babytheken" in Overzicht Website; each volunteer belongs to one. Which werkplaats step sends what: `Backend/README.md` → Mails.

### Open issues (TODOs in the code)
Every `TODO` comment in `Frontend/src` and `Backend/src`, December 2026. Tick here and remove the comment when done.
- [ ] **Designer:** confirm the Dutch labels in `Frontend/src/lib/labels.ts` against the Figma frames (the TODO comment is gone, the question is not).
- [ ] **Designer:** max rental time labels. Only 12 months ("Tot 1 jaar") is confirmed; the others are a guess (`Frontend/src/lib/labels.ts`).
- [x] ~~**Backend, team decision:** set the buggy to `uitgeleend` when a rental is created.~~ Obsolete: a rental now makes the buggy `gereserveerd`, the werkplaats moves it to `uitgeleend` on pickup. TODO comment removed.
- [ ] **Client:** legal basis, retention and host on the privacy page (`Frontend/src/pages/PrivacyPage/index.tsx:10`).
- [x] ~~Re-enable "Kenmerken Buggy" on the product page once the design is confirmed.~~ Obsolete: kenmerken go away everywhere (see "5. Feedback web 12/12").
- [x] **Client + backend:** confirmed `pricePerDay × days`; was a placeholder (`pricePerDay × days`, `TODO(pricing)` in `Frontend/src/lib/rental.ts` and `Frontend/src/pages/CartPage`). See "Pricing formula for a rental period" in `Backend/TASKS.md`.
