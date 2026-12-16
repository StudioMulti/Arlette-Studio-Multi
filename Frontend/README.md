# Frontend

The React app for Arlette Studio Multi. For the overview and quickstart, see the [root README](../README.md).

## Stack

React 19, TypeScript, Vite 8 with the React Compiler (through `@rolldown/plugin-babel`), react-router-dom 7, CSS modules, Vitest and ESLint.

## Scripts

| Command | What it does |
|---|---|
| `pnpm dev` | Dev server on http://localhost:5173 |
| `pnpm build` | Type-checks (`tsc -b`), then builds to `dist/` |
| `pnpm preview` | Serves the built `dist/` locally |
| `pnpm lint` | ESLint |
| `pnpm test` / `pnpm test:watch` | Vitest (node environment) |

## Backend connection

`VITE_API_URL` is the only setting. Set it in `.env` (local only, not in git: copy `.env.example`). Without a `.env` the frontend uses the local backend.

| Value | Effect |
|---|---|
| empty (default, see `.env.example`) | Local development: `/api` goes to `http://localhost:3000` |
| e.g. `https://api.example.com` (no `/api` at the end) | Live backend, used by `dev` (through the proxy) and by `build` |

- In development Vite **proxies `/api`** to the backend, so the browser sees same-origin requests and the `sid` session cookie keeps working.
- `.env.production` holds the live URL for builds. To keep working locally while `.env` points to the live backend, create `.env.local` with `VITE_API_URL=http://localhost:3000`.
- Restart the dev server, or rebuild, after you change it. The value is **not secret**: it ends up in the public bundle.

## Structure

```
src/
  main.tsx, App.tsx   entry and routes
  api/                typed fetch client (client.ts) plus one module per resource; types.ts mirrors the API contract
  pages/              one folder per screen (index.tsx + style.module.css)
  components/         reusable UI (BuggyCard, FilterPanel, Modal, AccountForm, …)
  context/            AuthContext (current user), ThemeProvider (site colours)
  hooks/              useApi, useBuggyFilters
  lib/                pure helpers: filters, format, labels, errors, routes (with tests)
  css/                global styles and colour variables
public/               static assets, .htaccess, robots.txt
```

The `@` import alias points to `src/`.

## Routes

| Path | Access | Screen |
|---|---|---|
| `/login` | public | Login (admin or volunteer) |
| `/wachtwoord-vergeten` | public | Staff ask for a password reset link |
| `/wachtwoord-vergeten/verzonden` | public | Confirmation, always the same: it never tells whether the account exists or the request failed |
| `/wachtwoord-herstellen?token=…` | public | Set a new password with the link from the mail |
| `/catalogus` | logged in | Catalogue with filters |
| `/buggy/:id` | logged in | Product page and rental request |
| `/admin` | admin | Dashboard |
| `/admin/website` | admin | Settings (buffer days, minimum price), website colours, brands |
| `/admin/buggies`, `/nieuw`, `/:id` | admin | Buggy overview, add, edit |
| `/admin/vrijwilligers`, `/nieuw`, `/:id` | admin | Accounts (add and edit open as dialogs over the overview) |

`/` redirects to the user's home page (`ROLE_HOME` in `src/lib/routes.ts`). Access is enforced by `components/RequireRole.tsx`. Every page has its own `ErrorBoundary`, which shows the friendly crash page (`components/ErrorPage`); unknown URLs show its 404 variant. Error text from the server is only shown for 4xx contract errors (`lib/errors.ts`); stack traces, 5xx text and browser errors never reach the screen.

## Theming

`ThemeProvider` loads `GET /api/theme` (public, checked again every 60 s) and writes the colours to CSS variables (`--bg-light`, `--accent-pink`, …). Admins change them under *Website-Kleuren*.

## Deployment

1. Set `VITE_API_URL` in `.env.production`. Include `https://`. The deploy workflow uses this file too; the GitHub secret `VITE_API_URL` is obsolete.
2. Run `pnpm build` and upload `dist/`.
3. On Apache, `public/.htaccess` (copied into `dist/`) sends page URLs like `/catalogus` to `index.html`, but keeps missing `/api` and `/assets` URLs as 404s.
4. The site is kept out of search results: a `noindex` meta tag in `index.html` and an `X-Robots-Tag` header in `.htaccess` (needs `mod_headers`). `public/robots.txt` allows crawling on purpose, so crawlers can read that noindex.

The backend's `FRONTEND_URL` must include the site's origin for CORS.

## More

[TASKS.md](TASKS.md) has the API contract, the mocking agreement, endpoint status and open issues (accounts, product fiche, GDPR/AVG).
