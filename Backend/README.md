# Backend

The REST API for Arlette Studio Multi. For the overview and quickstart, see the [root README](../README.md).

## Stack

Express 5 (ES modules), SQLite via better-sqlite3 (WAL mode, foreign keys on) or MySQL via mysql2, bcrypt, multer (image uploads), cors, dotenv. Tests use the built-in `node:test` runner with supertest.

## Scripts

| Command | What it does |
|---|---|
| `pnpm dev` | Starts the server with `node --watch` (restarts on file changes) |
| `pnpm seed` | Runs migrations and fills the DB with demo data: admin `Gwen` (`ADMIN_EMAIL`, default `admin@example.com`), technieker `Jens` (`technieker@example.com`, same password), in development also technieker `tech` / `tech`, 2 babytheken, 3 volunteers, 10 buggies, rentals in each werkplaats step, settings. Needs `ADMIN_PASSWORD`. |
| `pnpm test` | Runs `test/*.test.js` |

### Package manager

Use **pnpm**. `package-lock.json` exists only because the host installs with `npm ci`. After changing a dependency, update both lockfiles and commit them together:

```sh
pnpm install
npm install --package-lock-only
```

## Environment variables

Copy `.env.example` to `.env`. If a required variable is missing, the server stops at startup (`src/utils/env.js`).

| Variable | Required | Default | Notes |
|---|---|---|---|
| `PORT` | yes | | `3000` locally |
| `NODE_ENV` | yes | | `development` / `production` |
| `BASE_URL` | yes | | Public URL of this backend |
| `FRONTEND_URL` | yes | | Allowed CORS origin(s). Comma-separated for more than one. The first one is also the base of the "wachtwoord vergeten" links (`/wachtwoord-herstellen?token=...`) in reset mails. |
| `TRUST_PROXY` | behind a proxy | | Number of reverse proxies in front of the app, e.g. `1`. Rate limits then count the visitor's IP (from `X-Forwarded-For`) instead of the proxy's. Empty: trust nothing. `true` is refused: clients could fake their IP. Check once after deploying: a login from two networks should not share a limit. |
| `DB_ENGINE` | no | `sqlite` | `sqlite` or `mysql` |
| `DB_PATH` | no | `data/data.db` | SQLite only. Its folder is created if missing. |
| `DB_HOST` / `DB_PORT` | no | `localhost` / `3306` | MySQL only |
| `DB_USER` / `DB_NAME` | mysql only | | MySQL only. The database must exist. |
| `DB_PASSWORD` | no | | MySQL only |
| `UPLOAD_DIR` | no | `data/uploads` | Where uploaded images are stored |
| `ADMIN_EMAIL` | seed only | `admin@example.com` | Login email for the seeded admin |
| `ADMIN_PASSWORD` | seed only | | Password for the seeded admin |
| `SMTP_HOST` | no | | SMTP server, e.g. `smtp-auth.mailprotect.be`. Empty: mails are printed to the console. **Set it in production**: password reset links for staff only reach them by mail |
| `SMTP_PORT` | no | `587` | |
| `SMTP_SECURE` | no | `false` | `true` for port 465 |
| `SMTP_USER`, `SMTP_PASSWORD` | no | | SMTP login |
| `MAIL_FROM` | no | `SMTP_USER` | Sender address |
| `SESSION_SECRET` | no | | Not used by the code at the moment. Sessions are stored in the database. |

## Structure

```
src/
  server.js          starts the HTTP server
  app.js             runs migrations, sets up CORS and JSON, mounts /api
  routes/            URL → controller (index.js mounts everything)
  controllers/       request handling and validation
  models/            SQL queries (brands, buggies, sessions, settings, types)
  middleware/        auth (loadUser / role guards), errorHandler, rateLimit (login: 10 tries per 15 min per IP), upload
  migrations/        numbered schema migrations, one folder per engine (sqlite/, mysql/)
  utils/             ApiError, validate, serialize, codes (buggy codes), env
  constants/buggy.js statuses, colours, seat types, default brands and types
  scripts/seed.js    demo data
test/                one file per area, plus setup.js
```

## Database and migrations

- `DB_ENGINE` picks SQLite (file at `DB_PATH`, `data/` is gitignored) or MySQL 8 (`DB_HOST`, `DB_NAME`, ...).
- `src/config/db.js` exposes one async API for both: `db.get`, `db.all`, `db.run` (returns `{ id, changes }`), `db.exec` and `db.transaction(async () => ...)`. Params are positional `?` or one object with `@name` placeholders. Write portable SQL; `COLLATE NOCASE` is fine (stripped on MySQL, whose tables are case-insensitive already). Quote the `settings.key` column as `` `key` ``.
- On startup every `src/migrations/<engine>/NN-name.js` that hasn't run yet runs in order. Applied migrations are recorded in the `migrations` table.
- **Adding a migration:** add it to **both** folders with the same next number. SQLite: `export function up(db)` gets the sync better-sqlite3 handle. MySQL: `export async function up(db)` gets the async API. Never edit a migration that has already run. `mysql/01-init.js` is the SQLite history 01–13 in one step.
- **Reset local data:** stop the server, delete `data/data.db*`, then run `pnpm seed`.

## Uploads

Images are saved in `UPLOAD_DIR` and served at `/api/uploads/<file>`. The API returns them as absolute-path URLs such as `/api/uploads/abc.jpg`.

## API

- Everything lives under `/api`. `GET /api/health` returns `{ "status": "ok" }`.
- Requests and responses are JSON with camelCase fields. Image uploads use `multipart/form-data`.
- Auth uses an httpOnly session cookie `sid`. Clients must send `credentials: "include"`.
- Success responses return the resource or array directly, with no wrapper.
- Errors always look like this:
  ```json
  { "error": { "code": "VALIDATION_ERROR", "message": "…", "fields": { "email": "Ongeldig e-mailadres" } } }
  ```
  The codes are `VALIDATION_ERROR` 400, `UNAUTHENTICATED` 401, `FORBIDDEN` 403, `NOT_FOUND` 404, `CONFLICT` 409 and `INTERNAL` 500.
- The full contract (types and every endpoint) is in [TASKS.md](TASKS.md#api-contract-shared--keep-in-sync-with-frontendtasksmd). Keep it in sync with `../Frontend/TASKS.md`.
- [requests.http](requests.http) has ready-to-run example requests.

## Domain notes

- **Buggy statuses:** `beschikbaar`, `uitgeleend`, `te_herstellen`, `in_reparatie`. Volunteers only see `beschikbaar` (`LENDABLE_STATUS`); only that status can be lent out, by anyone.
- **Buggy code** (e.g. `PLBUG001`) = type prefix (first 2 letters) + brand short code + a counter per brand. It is set once when the buggy is created and printed on the passport.
- **Brands and types** are admin-managed. Renaming one updates every buggy that uses it. You can't delete one while a buggy still uses it (409).
- **"Type buggy"** (`buggy_categories`, `/api/buggy-categories`) is the catalogue filter admins manage; a buggy can have several (`categories`, a list of keys). The key never changes after a rename, because filter links and the Bouw je buggy tool use it.
- **Passport checklists** live on the type (`subtitle` + ordered `parts`), edited via `PUT /api/buggy-types/:id/checklist` (admin). Defaults are in `constants/buggy.js` (`DEFAULT_CHECKLISTS`); a new type gets its own name as subtitle and the plooibuggy parts. Renaming keeps the checklist.
- **Promises** ("Waarom kiezen voor de Buggytheek" on the product page) are the `promises` setting: `GET /api/promises` (logged in), `PUT` (admin, 1–6 texts). Never saved = the design texts in `constants/settings.js` (`PROMISE_DEFAULTS`). The checkmark can be replaced by an admin SVG (`promiseIcon` setting, `/api/promises/icon`), served with a CSP that blocks scripts.
- **"Past met"** (`compatibleWith`) works both ways: saving buggy A also updates buggy B.
- **Rentals** check that the start date is at least `bufferDays` from today. Creating a rental does not yet set the buggy to `uitgeleend` (TODO in `controllers/rentals.js`).
- **Prices** are calculated by the backend when an order is placed (`constants/rental.js` → `rentalPrice`, from the buggy's stored `pricePerDay`) and saved on each rental and on the order (`total_price`). The client never sends a price. The formula is still a placeholder (`TODO(pricing)`).

## Tests

Run `pnpm test`. `test/setup.js` creates a fresh temporary database and upload folder for each run and adds an admin and a volunteer, so tests never touch `data/`.

## Mails

| Moment | Trigger | Klant | Arlette | Babytheek |
|---|---|---|---|---|
| Order placed | `POST /api/orders` | ✓ (overview of the reservation, not an invoice) | ✓ | ✓ |
| Ready at Arlette | rental → `klaar` | ✓ | | ✓ |
| Picked up (by the babytheek) | rental → `opgehaald` | ✓ | ✓ | ✓ |
| Back at Arlette | rental → `terug` | ✓ | ✓ | ✓ |
| Inspection OK | the returned buggy becomes `beschikbaar` (inspection, maintenance or status change); not when scrapped | | | ✓ |
| Cancelled | rental → `geannuleerd` (admin, before pickup) | ✓ | ✓ | ✓ |

Arlette supplies the buggy to the babytheek; the klant gets it there. Payment is between Arlette and the babytheek, so no mail mentions it.

Texts are templates with `{placeholders}` and simple formatting (`src/utils/mailFormat.js`), sent as HTML plus plain text. Defaults: `src/constants/mailTemplates.js`. Admins edit them, and who receives each mail (none = not sent; the table above shows the defaults), in "Overzicht Website" → E-mails (`/api/mail-templates`); edits are stored in the `mailTemplates` setting, a template never edited follows its default.

The babytheek is the one of the volunteer who placed the order (copied onto the order). Arlette's address is the `arletteEmail` setting ("Overzicht Website"). Babytheken are managed at `/api/babytheken` (admin). Mails go out after the commit; a failed mail is logged and never fails the request.

## Warning

Combell clears the data folder the backend uses when the backend is restarted; this does not cause data loss apart from any images that were uploaded
