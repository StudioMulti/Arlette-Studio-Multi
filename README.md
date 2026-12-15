# Arlette Studio Multi

A web app for lending out buggies (strollers).

- **Volunteers** (`vrijwilliger`) log in with a 6-digit code. They browse the buggy catalogue and reserve buggies for families.
- **Techniekers** (`technieker`) log in with an email address and password. They prepare, hand out, take back, inspect and repair buggies in the Werkplaats. They never see prices or a family's email address.
- **Admins** log in with an email address and password. They do the same and manage buggies (photos, codes, buggy passport), brands, buggy types, babytheken, all accounts, orders and privacy requests, mail templates, general settings and the website colours.

The screens are designed in the Figma file **"Prototype Arlette FINAL"** (page *design*). The UI text is in Dutch.

## Stack

| Part | Tech |
|---|---|
| [`Frontend/`](Frontend/README.md) | React 19, TypeScript, Vite 8 (React Compiler), react-router 7, CSS modules, Vitest |
| [`Backend/`](Backend/README.md) | Node, Express 5 (ES modules), SQLite (better-sqlite3), bcrypt, multer |

Both use **pnpm**.

## Quickstart

You need Node 22+ and pnpm.

**1. Backend** (http://localhost:3000)

```sh
cd Backend
cp .env.example .env      # then set ADMIN_PASSWORD
pnpm install
pnpm seed                 # creates data/data.db with demo data
pnpm dev
```

**2. Frontend** (http://localhost:5173), in a second terminal

```sh
cd Frontend
pnpm install
pnpm dev                  # proxies /api to the backend on :3000
```

Leave `VITE_API_URL` empty for local development. See [Frontend/README.md](Frontend/README.md#backend-connection).

### Demo logins (from the seed)

| Role | Login |
|---|---|
| Admin | email `admin@example.com` (or your `ADMIN_EMAIL`), password = your `ADMIN_PASSWORD` |
| Volunteer | code `075647` (also `381920`, `552013`) |

After login, admins land on `/admin` and volunteers on `/catalogus`. Admins can also browse the catalogue.

## More details

| Topic | Where |
|---|---|
| Env variables, database and migrations, uploads, API conventions, tests | [Backend/README.md](Backend/README.md) |
| Routes, code structure, API client, theming, deployment | [Frontend/README.md](Frontend/README.md) |
| Full API contract (types and endpoints) | [Backend/TASKS.md](Backend/TASKS.md#api-contract-shared--keep-in-sync-with-frontendtasksmd) |
| Release notes per version | [CHANGELOG.md](CHANGELOG.md) |
| Example requests (VS Code REST Client / JetBrains HTTP client) | [Backend/requests.http](Backend/requests.http) |
| Open tasks and issues (accounts, product fiche, GDPR/AVG) | [Backend/TASKS.md](Backend/TASKS.md), [Frontend/TASKS.md](Frontend/TASKS.md) |

## Workflow

- Branches: `main` (stable), `dev` (integration), `f/<feature>` for feature work, merged into `dev`.
- Commit messages use conventional prefixes: `feat:`, `fix:`, `docs:`, `style:`, `test:`.
- The **API contract** section is identical in `Backend/TASKS.md` and `Frontend/TASKS.md`. If you change it, change both files in the same commit and tell the other dev.
