# Backend TASKS

Source of truth for screens: Figma file **"Prototype Arlette FINAL"**, page **design**
(everything except the `Scrapyard` section).

Stack (already set up): Express 5, better-sqlite3, bcrypt, cors, dotenv, ES modules.
Frontend counterpart: `../Frontend/TASKS.md`. **Section "API contract" is identical in both files. If you change it, change it in both files in the same commit and tell the other dev.**

---

## API contract (shared — keep in sync with Frontend/TASKS.md)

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

## Backend tasks

### 0. Groundwork
- [x] Mount all routers under `/api` (`app.use('/api', router)`); move `/health` to `/api/health`.
- [x] Add `.env.example`: `PORT=3000`, `NODE_ENV=development`, `BASE_URL=http://localhost:3000`, `FRONTEND_URL=http://localhost:5173`, `SESSION_SECRET=`, `DB_PATH=data/data.db`, `UPLOAD_DIR=data/uploads`.
- [x] Set `cors({ origin: allowedOrigins, credentials: true })` (needed if the frontend ever calls the backend without the proxy).
- [x] Error handler → output the contract error shape. Add `class ApiError(status, code, message, fields?)` in `src/utils/`, plus a 404 fallback for unknown `/api/*`.
- [x] Small validation helper (or `zod`) that throws `VALIDATION_ERROR` with `fields`.
- [x] Helper `toCamel(row)` / per-entity serializers so responses match the types exactly (e.g. `images` stored as JSON text → array, `is_new` 0/1 → boolean).
- [x] Bug fix: `src/migrations/01-create-user.js` uses MySQL syntax (`BIGINT UNSIGNED AUTO_INCREMENT`), which SQLite does not auto-increment. Use `INTEGER PRIMARY KEY AUTOINCREMENT`. Nothing is deployed yet, so just rewrite migration 01 (and delete your local `data/data.db`).

### 1. Database (migrations in `src/migrations/`)
- [x] `01-create-users`: `id, role ('admin'|'vrijwilliger'), first_name, last_name, name UNIQUE NULL (admin login), password_hash NULL, code UNIQUE NULL (6 digits, vrijwilliger login), created_at`.
- [x] `02-create-sessions`: `id TEXT PK (random 32 bytes hex), user_id FK, expires_at`.
- [x] `03-create-buggies`: `id, code UNIQUE, name, brand, status CHECK(...), zone, max_weight_kg, max_rental_months, features TEXT (JSON array), images TEXT (JSON array), is_new INTEGER, created_at`.
- [x] `04-create-settings`: single-row key/value table holding `bufferDays`, `minimumPrice`, and the theme JSON.
- [x] `05-create-rentals`: `id, buggy_id FK, volunteer_id FK, contact_name, email, phone, start_date, created_at`.
- [x] `06-create-needs`: `id TEXT PK, label, category, info, features TEXT (JSON)`.
- [x] Seed script (`pnpm seed`): 1 admin (Gwen / password from env), a few volunteers (e.g. Jan Allen 075647), ~10 buggies with the Figma data (Belino Prima/AroTeam, Oxford Cabin Lightweight Travel Stroller/Maxi-Cosi…), default settings (buffer 15, min price 15.60), default theme (copy hex values from `Frontend/src/css/consts/colours.css`), needs ("veel ruimte", "meer ondersteuning", "veel wandelen", "korte afstanden" with the info texts from Figma).

### 2. Auth (`/api/login`, `/api/logout`, `/api/me`)
- [x] Admin login: name + bcrypt password. Volunteer login: code only.
- [x] Create session row, set cookie `sid` (`httpOnly`, `sameSite: 'lax'`, `secure` in production, 7 days).
- [x] Middleware `loadUser` (reads cookie, attaches `req.user`), `requireAuth`, `requireRole('admin')`.
- [x] Rate-limit login a bit (6-digit codes are brute-forceable): e.g. max 10 attempts / 15 min per IP. Over the limit returns `429 TOO_MANY_REQUESTS` with `Retry-After`. Limits count per IP (set `TRUST_PROXY` behind a reverse proxy) and, for staff logins, reset mails and password changes, also per account.
- [x] Response = `User` type (never return hash/code).

### 3. Buggies
- [x] CRUD per contract; backend generates `code` (10 digits, unique).
- [x] Filtering via query params (see contract). Vrijwilliger never sees `in_reparatie`/`te_herstellen` buggies.
- [x] `related`: same brand / same type, excluding itself, available only, max 4.
- [x] Image upload with `multer` → `UPLOAD_DIR`, serve statically at `/api/uploads`. Validate mime + size. Delete files on buggy delete.
- [x] Passport print (`/passport`): simple HTML page with name, brand, code (+ QR/barcode optional). Frontend opens it in a new tab and calls `window.print()`.
- [ ] **Obsolete since `f/buggy-passport-checklist`:** the passport is now the per-type inspection sheet rendered by the frontend (`Frontend/src/pages/BuggyPassport`, checklists in `Frontend/src/lib/passport.ts`). `GET /api/buggies/:id/passport` and `src/views/passport.js` are unused. Follow-ups: see "11. Open issues (passport)".
- [x] Product fiche (`08-buggy-fiche`): intake ID, type, model, kleur, type zitje, mutual "past met", prijs per dag, omschrijving. See "Product fiche" in the contract.
- [x] Brands table + `/api/brands` CRUD (rename carries over to buggies, delete blocked while in use).
- [x] Buggy types table + `/api/buggy-types` CRUD, same rules as brands.
- [x] Buggy code = type prefix + brand short + per-brand counter (`09-buggy-codes`). Old 10-digit codes are kept. Changing a buggy's type or brand keeps its code. Frontend: brand short field and type manager done (December 2026).

### 4. Needs wizard / matching
- [x] Kenmerken removed (`27-drop-features`): the wizard is now Build your buggy, an extension of the catalogue filters. No `features` on buggies, no `/api/features`, `/api/feature-categories` or `/api/match`.

### 5. Rentals (ProductPageForm)
- [x] Validate email/phone, `startDate >= today + settings.bufferDays` → else `VALIDATION_ERROR` with `fields.startDate` = "U kunt alleen een startdatum kiezen die {n} dagen vanaf vandaag ligt.".
- [x] Store with `volunteer_id = req.user.id`. The buggy becomes `gereserveerd` (hidden from the catalogue); the werkplaats moves it on (see "Werkplaats" below).
- [x] Setting defaults (`13-settings-defaults`): `maxBufferDays` 112 and `maxRentalDays` 365 are written into `settings` when missing (`constants/settings.js`, read through `readSettings()` in `models/settings.js`), so "Overzicht Website", the cart and `POST /api/orders` all use the stored values. Restart the backend after pulling.
- [x] Orders (`12-create-orders`): table `orders` (contact details once per order); `rentals` gets `order_id`, `end_date`, `months`. `POST /api/orders` validates every item (start date within `bufferDays`..`maxBufferDays`, months from 1 up to `maxRentalMonths` and within `maxRentalDays` days, no duplicates) and inserts all rentals in one transaction. `POST /api/rentals` still works but the UI no longer uses it.
- [x] Rental price (`14-rental-price`, MySQL `02-rental-price`): `POST /api/orders` calculates each item's price itself from the buggy's stored `pricePerDay` (`constants/rental.js` → `rentalPrice`, same placeholder formula as the frontend: `pricePerDay × days`, rounded to cents) and stores it on the rental (`price_per_day`, `days`, `price`) plus the order total (`orders.total_price`). Prices sent by the client are ignored. The response includes them (see `Order`). Needed for the confirmation e-mail and to document the rental. Rentals made earlier, and the legacy `POST /api/rentals` (no period), have `NULL` prices. Restart the backend after pulling.
- [x] Retention: finished rentals (`afgerond`, `geannuleerd`) are deleted 24 months after the buggy is returned (`models/rentals.js` → `purgeOldRentals`, run at startup and then once a day from `server.js` via `utils/daily.js`). Orders left without rentals go too. Uses `returned_at`, falling back to `end_date` (`start_date` for legacy rentals). Rentals still running are never deleted.
- [x] **Werkplaats** (`18-rental-flow`, MySQL `06-rental-flow`): `rentals.status` + `returned_at`; buggies get the statuses `gereserveerd`, `te_inspecteren`, `af_te_schrijven`, `afgeschreven` and `needs_repair`, `needs_cleaning`, `scrapped_at`. Existing rentals are backfilled: started rentals of a lent buggy → `opgehaald`, other ended ones → `afgerond`, the rest → `gereserveerd` (and their buggy too). Flow: order → gereserveerd → klaar → opgehaald → terug (buggy te_inspecteren, repair + cleaning not done) → inspection → beschikbaar, te_herstellen (repair/cleaning ticked off) or af_te_schrijven. A technieker can propose scrapping, only an admin scraps (`afgeschreven`, undo possible) and a daily job deletes scrapped buggies after 14 days (`purgeScrappedBuggies`). Their rentals go with them (`ON DELETE CASCADE`); the order row and total stay.
- [x] **Intake** (`23-intake-status`, MySQL `11-intake-status`): status `intake` added to the buggies CHECK. Every new buggy starts in `intake` (repair + cleaning to do), whatever `status` the create sends (that field is now unused on create), and goes through the same inspection as `te_inspecteren` (werkplaats tab "Intake", first tab; "Reservaties" still opens by default). Tests create lendable buggies with `createLendable` (test/setup.js).

### 6. Volunteers (admin)
- [x] CRUD per contract. Generate unique 6-digit code when omitted; `CONFLICT` if a given code already exists.
- [x] Deleting a volunteer also deletes their sessions and photo.
- [x] Gemeente + photo (`07-add-volunteer-profile`).
- [x] `POST /api/admins`: create another admin (bcrypt, unique `name`).

### 7. Admin dashboard / settings / theme
- [x] `GET /api/dashboard`: buggies grouped by status (every status, 0 if none); admins also get `accounts` per role (Admins / Techniekers / Vrijwilligers). The old "gebruikte accounts / totaal aantal" counts are gone.
- [x] `GET/PUT /api/settings`, `GET/PUT /api/theme` (validate hex `^#[0-9a-fA-F]{6}$`). `GET /api/theme` is public — the frontend `ThemeProvider` already polls it every 60s.

### Technieker role: what a technieker gets
- Werkplaats (`/api/rentals`, inspection, maintenance, scrap proposals), buggy create/edit and images, read-only brands and types, the dashboard's buggy counts.
- **Not:** prices (`pricePerDay` is left out of every buggy response, `minimumPrice` out of `GET /api/settings`), customer email, ordering (`POST /api/orders` and `/api/rentals` are admin/vrijwilliger only), volunteers (the list holds login codes), volunteer photos, settings, theme, accounts, deleting or scrapping buggies.

### Obsolete after the werkplaats change
- `DashboardStats.volunteers` (`used` / `total`) and the "TODO define gebruikt": replaced by `accounts` per role.
- The technieker's read-only volunteer list: `GET /api/volunteers` is admin only again. The frontend's read-only volunteer mode (`VolunteerCard` `editable`) was removed.
- `includeLent` on `GET /api/buggies` was already ignored; a reserved or lent buggy is never in the catalogue.

### 8. Quality
- [x] A `requests.http` (or Bruno/Postman collection) with one example per endpoint — doubles as documentation for the frontend dev.
- [x] Basic tests (`node --test` + supertest) for auth and the error shape.

### 9. Open issues (accounts)
- [x] ~~**Decide:** `/api/uploads` is public.~~ It is behind `requireAuth` + `canSeeUpload` now (`src/routes/index.js:23`).
- [x] `PUT`/`DELETE /api/admins/:id` (December 2026): edit name, email, role and password; delete. You can't change your own role or delete yourself, which also keeps the last admin. Tests: `test/staff-accounts.test.js` (one admin login for the file, because of the login rate limit).
- [ ] `POST /api/admins`: a simultaneous duplicate `email` returns `INTERNAL` instead of `CONFLICT` (`controllers/admins.js` checks, then inserts without catching the unique error; the column still refuses it).
- [ ] Dead code, remove or use: `SESSION_SECRET` (never read). (`setBuggyStatus` is used again by orders.)

### 10. Open issues (product fiche)
Checked with one-off requests against a test database (December 2026). "Confirmed" means the behaviour was seen, not guessed.

**Ask the client**
- [x] ~~Should a buggy get its real `code` only once it is uitleenklaar?~~ No (client, 2026-12-10): buggies are created before they get a passport, the code stays from create, and a returned buggy is re-intaken under the same code.
- [x] ~~How does `pricePerDay` relate to `minimumPrice`?~~ Linked in code: `pricePerDay` must be ≥ `minimumPrice` (`controllers/buggies.js`), and raising the minimum raises every buggy below it (`controllers/admin.js` `updateSettings`).
- [ ] Should "past met" follow type rules (onderstel ↔ draagmand/zitje)? Any pair is allowed now, including plooibuggy ↔ plooibuggy.
- [x] **Pricing formula for a rental period.** Confirmed by the client: `pricePerDay × days`. The backend now calculates, stores and returns the price (see "Rental price" above), but with the same placeholder formula as the cart (`pricePerDay × days`): `Backend/src/constants/rental.js` and `Frontend/src/lib/rental.ts` → `rentalPrice()`, both marked `TODO(pricing)`. Once the client gives the real formula (and how `minimumPrice` fits in): change both together (or add `GET /api/price?buggyId&startDate&months` for the cart preview and remove the frontend copy). Note: the day count includes 29 February, unlike `rentalLength` for the max period.

**Decide in the team**
- [ ] `intakeId` is not unique: two buggies can share `INT-77`. Make it unique? (Searchable: done, `q` covers it, `models/buggies.js:37`.)
- [ ] The backend accepts any `maxWeightKg` (confirmed: `99` → `201`). Only the form limits it to 15/22. Enforce it in `validateInput` too?
- [ ] `pricePerDay: 0` is only allowed while `minimumPrice` is 0. Require > 0 regardless?
- [ ] `intakeId` is sent to volunteers in every `Buggy` response. It's harmless, but it's admin-only information.
- [ ] `related` ("Zie ook") ignores `type` and "past met". Use them in the score?

**Bugs / cleanup**
- [x] `pnpm seed` uses `Maxi Cosi`, same as the default list.
- [ ] `syncCompatible` reads every buggy on each save. That's fine for this data set, but worth knowing.
- [x] Brand `short` must be exactly 3 letters or digits (decided December 2026). `controllers/brands.js` accepted 1–3; existing data was already 3 (migration `11-brand-short-length`).

**Needs testing**
- [ ] Migration `08` on a **copy of the real database** (only run on fresh/test databases so far). Check that every brand already in use ends up in `brands` and that existing buggies still save.
- [ ] Add these to `test/buggies.test.js` (each one works when checked by hand, but isn't in the suite yet): `color`/`seatType` `null`; negative `pricePerDay` → 400; unknown id in `compatibleWith` → 400; a volunteer's `/compatible` leaves out repair buggies (admin's includes them); renaming a brand to a different capitalisation (`Zeta` → `ZETA`) is allowed.
- [x] Old clients: `POST /api/buggies` without `type`/`compatibleWith`/`pricePerDay` gets 400. `requests.http:63-96` has a full fiche example.

### 11. Open issues (passport)
Since December 2026 (`f/buggy-passport-checklist`) the passport is the per-type inspection sheet for a buggy that comes back from a rental. The frontend renders it (`Frontend/src/pages/BuggyPassport`, checklists in `Frontend/src/lib/passport.ts`) from `GET /api/buggies/:id`; the backend has no passport logic in use anymore.

> **Linked issues:** these go together with "Open issues (passport)" in `Frontend/TASKS.md`. Items marked 🔗 need work on both sides; agree on the approach before starting either half.

**Cleanup**
- [x] Remove the obsolete `GET /api/buggies/:id/passport`, `passport()` in `controllers/buggies.js`, `src/views/passport.js`, its line in `Backend/README.md` and the endpoint row in the contract (both TASKS files). Nothing calls them anymore.
- [x] "Needs testing" above lists "passport prints type + intake ID". Drop it with the endpoint; it tests the old page.
- [x] 🔗 Contract "Intake ID vs code" fixed in both files: the passport prints `code` (client, 2026-12-10).

**Decide in the team / ask the client**
- [x] 🔗 **Checklists per type** (December 2026): migration `20-passport-checklists` (MySQL `08-passport-checklists`) adds `checklist_subtitle` + `checklist_parts` (JSON) to `buggy_types`, seeded with the 4 client sheets; other types get the plooibuggy parts. `PUT /api/buggy-types/:id/checklist` (admin). A new type starts with the plooibuggy parts. Restart the backend after pulling. Not run on MySQL yet.
- [ ] 🔗 **Prefill "Vrijwilliger" and "Datum".** Today both are blank for handwriting. Prefilling needs the last rental of a buggy (volunteer name/code, end date); no endpoint returns rentals per buggy. Something like `GET /api/buggies/:id/rentals?last=1` (admin).
- [ ] 🔗 **Store inspection results?** The sheet is paper only. If the client wants a digital record: table `inspections` (buggy_id, user_id, date, overall grade A–D, remarks) + `inspection_parts` (part, grade, missing, n.v.t., remark), `POST`/`GET /api/buggies/:id/inspections`. Could also set the buggy status (e.g. `te_herstellen` on a D).

- [x] Mails (`19-babytheken`, MySQL `07-babytheken`): table `babytheken`, `users.babytheek_id`, `orders.babytheek_id` (copied from the volunteer), setting `arletteEmail`. Order, klaar, opgehaald, terug and the release of a returned buggy send mails; see README → Mails.
- [x] Schema cleanup (`21-schema-cleanup`, MySQL `09-schema-cleanup`): `buggies.type_id`/`brand_id` are foreign keys (ON DELETE RESTRICT) instead of names, "past met" is the link table `buggy_compatibility` (both directions) instead of the JSON column `compatible_with`. Rentals lose `volunteer_id`, `contact_name`, `email`, `phone` (read from the order), `end_date` and `days` (computed from `start_date` + `months`); `order_id` is required, legacy rentals got an order of their own. Legacy `POST /api/rentals` removed. Indexes on the columns used in lookups. Expired sessions are deleted daily. Not run on MySQL yet.

### 12. Feedback web 12/12 (Figma section "feedbaCK WEB 12/12", 598:15526)
Backend halves of the 🔗 items in "5. Feedback web 12/12" in `Frontend/TASKS.md` (comments by Kiara, 2026-12-13).
- [x] **Model required**: `validateInput` rejects an empty `model` (`fields.model`). Migration `26-model-required` (MySQL `14-model-required`) fills empty models with the name. Restart the backend after pulling.
- [x] **Reject a scrap proposal → previous status** (`25-status-before-scrap`, MySQL `13-status-before-scrap`; `Buggy.statusBeforeScrap`): `DELETE /api/buggies/:id/scrap-proposal` always goes back to `te_herstellen`. Store the status before the proposal (e.g. `status_before_scrap`) and return to it (intake / te_inspecteren / te_herstellen / in_reparatie). Update the contract row.
- [x] ~~**Admin scraps directly**~~ Not needed: the comment was about the dialog's wording; an admin's proposal already lands straight in Buiten gebruik. Was: **Admin scraps directly**: allow an admin to go straight to `afgeschreven`/buiten gebruik without a proposal (e.g. `POST /api/buggies/:id/scrap` from the same statuses as a proposal, with `scrapReason`). Agree with frontend.
- [x] **Volunteer code always generated**: `VolunteerInput.code` is ignored/rejected; the backend always generates it. Update the contract.
- [x] **Babytheek required for a volunteer**: no "Geen"; validate `babytheekId` on create/update. Check why the dropdown was empty (no babytheken seeded on the server?).
- [x] **Type afkorting optional**: `POST`/`PUT /api/buggy-types` accept an optional `prefix` (2 letters, unique), derived from the name when left out. Update the contract.
- [x] **Remove kenmerken**: features are dropped from the site. The needs wizard is now Build your buggy (BYB, Figma section "byb"), just an extension of the catalogue filters (`GET /api/buggies` query params), so `POST /api/match` goes too. Remove `features` from `Buggy`/`BuggyInput`, the `/api/features` and `/api/feature-categories` endpoints and the tables (migration).
- [x] ~~Optional: `overdue` flag on `StaffRental`~~ Not needed: the frontend already shows "Te laat terug" from `endDate`. Was: `overdue` flag on `StaffRental` (endDate < today, not returned), if the frontend shouldn't compute "Te laat" itself.

### Before 1.0.0 goes live
- [x] **`serve` wiped the database.** Fixed in 1.2.2: the root `package.json` script only starts the server.
- [ ] Add a safe way to create the first admin (now only `npm run seed`, which clears the database).

### 13. Security improvements (open)
Known and accepted for now (code review, December 2026). The frontend half is in "Open issues (GDPR / AVG)" in `Frontend/TASKS.md`.

**High priority**
- [ ] **Volunteer login has no limit across IPs** (`src/routes/auth.js`, `controllers/auth.js`). A 6-digit code is the only credential and `POST /api/login` only limits it per IP (10 / 15 min): a wrong code belongs to no account, so there is nothing else to count by. Someone with many IPs can keep guessing until a code fits, then place orders (reserving buggies, sending mails) in that volunteer's name. Fix: also count wrong codes in one bucket for all IPs together, set high enough that normal typos never reach it (over the limit, every volunteer has to wait), and/or use longer codes.

**Medium priority**
- [ ] **Rate limits count the full IPv6 address** (`src/middleware/rateLimit.js`, `byIp`). One connection usually gets a whole /64, so a visitor can take a new address for every request and never reach a per-IP limit. This also weakens the volunteer login above. Fix: use the /64 prefix as key for IPv6. Keep IPv4-mapped addresses (`::ffff:1.2.3.4`) on their IPv4 address, or all IPv4 visitors share one bucket.
- [ ] **Reset links survive an email change** (`controllers/account.js` `updateMyEmail`, `controllers/admins.js` `update`). A link already mailed to the old address still works until it expires (1 hour), so whoever reads that mailbox can take over the account. Fix: call `deleteUserPasswordResets` when the email changes, as a password change already does, and add "email change" to the `/api/password/reset` row in the contract (both files).
- [ ] **No security headers on the API and uploads** (`src/app.js`, `src/routes/index.js`). Only the promise icon sets `nosniff` and a CSP. Without them a browser may guess a file's type, open an answer as a page or use plain http. Fix: `helmet` with nosniff, HSTS, Referrer-Policy and a strict CSP (the API serves no pages). Watch out: helmet's default `Cross-Origin-Resource-Policy: same-origin` blocks the buggy photos, because the frontend runs on another host; set it to `same-site` or `cross-origin`.
- [ ] **Personal data in the logs** (`utils/mail.js`). A failed mail logs the recipient's address. Without `SMTP_HOST` the whole mail goes to the console, also in production: a family's contact details, or a working reset link. Fix: log the order number or template instead of the address, and never print the mail text when `NODE_ENV=production`.
- [ ] **Erasing an order does not reach logs, sent mails or backups** (`controllers/orders.js` `erase` only changes the database). A family's details stay there after an erasure request (art. 17). Fix: agree on how long the host keeps logs and backups and how long the mailboxes keep mails, and write down what an admin does by hand. After restoring a backup, erase those orders again.

**Low priority**
- [ ] **The check on account photos can be bypassed** (`src/middleware/upload.js`, `canSeeUpload`). It looks up the raw path, while `express.static` decodes it, so `/api/uploads/%73eed-admin.jpg` skips the "owner or admin only" check that `seed-admin.jpg` gets. Confirmed December 2026: a logged-in volunteer gets 200 instead of 403. The risk is small: you must be logged in and know the filename, which is a random UUID for real uploads. Fix: `decodeURIComponent` the name before the lookup (400 when it can't be decoded), and add a test with an encoded name.
- [ ] **Uploads are checked only by the type the client claims** (`src/middleware/upload.js`, `file.mimetype`). Any logged-in user can store another kind of file as a photo (`POST /api/me/photo`). The risk is small: the name is random, the extension is always jpg/png/webp and only logged-in users can open it. But without `nosniff` nothing stops a browser from guessing the type. Fix: check the first bytes of the file (or re-encode the image, which also removes GPS data) and send `nosniff`.
- [ ] **Using a reset token is not atomic** (`models/passwordResets.js` `findPasswordResetUser`, `controllers/passwordReset.js` `resetPassword`). The token is looked up first and deleted only after hashing and saving the password, so two requests at the same moment can both succeed with one "single use" link; the last password wins. Fix: after hashing, delete the token and save the password in one transaction, and go on only if the delete removed a row.
- [ ] **Someone can lock a staff member out on purpose** (`src/routes/auth.js`, `byEmail`). The limits per email also count a stranger's attempts: 20 logins / 15 min or 3 reset requests / hour on a known address block its owner until the window ends. Known trade-off: without these limits, guessing one password from many IPs is not slowed down. If it ever happens: count only failed logins, or let a browser that logged in before skip the limit per email.
