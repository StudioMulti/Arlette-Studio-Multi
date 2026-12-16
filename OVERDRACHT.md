# Overdracht – Arlette Buggytheek

## 1. Inleiding

Dit document is de overdracht van het project **Arlette Buggytheek**, een webapp om buggy's uit te lenen aan gezinnen.

De app heeft drie soorten gebruikers:

- **Vrijwilligers** loggen in met een code van 6 cijfers. Ze bekijken de catalogus en reserveren buggy's voor gezinnen.
- **Techniekers** loggen in met e-mail en wachtwoord. Ze werken in de Werkplaats: buggy's klaarzetten, meegeven, terugnemen, nakijken en herstellen. Ze zien geen prijzen en geen e-mailadressen van gezinnen.
- **Admins** loggen in met e-mail en wachtwoord. Ze kunnen alles: buggy's, merken, types, babytheken, accounts, bestellingen, privacyverzoeken, mailtemplates, instellingen en de kleuren van de website beheren.

De code staat op GitHub, de live versie draait op `buggytheek.brussels`.

---

## 2. De app

- **Live website**: `<VUL AAN: https://buggytheek.brussels ?>`
- **Backend (API)**: `https://api.buggytheek.brussels`
- **Hosting**: Combell

### 2.1. GitHub

De code staat op **[github.com/lolpowerluke/Arlette-Studio-Multi](https://github.com/lolpowerluke/Arlette-Studio-Multi)**.

Structuur:

| Map | Inhoud |
|---|---|
| `Frontend/` | De website (React, TypeScript, Vite) |
| `Backend/` | De server en database (Node, Express, SQLite of MySQL) |
| `README.md` | Technische uitleg voor ontwikkelaars |
| `CHANGELOG.md` | Wat er in elke versie zit |

Toegang krijgen:

1. Maak een account op [github.com](https://github.com/signup).
2. Vraag de eigenaar om je toe te voegen als *collaborator*, of om de repository naar jullie eigen account/organisatie over te dragen (*Settings → Transfer ownership*).

> 📷 **Afbeelding:** screenshot van de GitHub-repository (startpagina met mappen `Frontend/`, `Backend/` en de README), met het tabblad *Settings* omcirkeld.

Automatisch online zetten: bij elke wijziging in `Frontend/` op de branch `main` bouwt GitHub de website en zet ze op de server (`.github/workflows/deploy.yml`). Daarvoor zijn deze **secrets** nodig in *Settings → Secrets and variables → Actions*:

- `SSH_HOST`, `SSH_USERNAME`, `SSH_KEY` (toegang tot de Combell-server)

Neem je de repository over, stel deze secrets dan opnieuw in.

> 📷 **Afbeelding:** screenshot van *Settings → Secrets and variables → Actions* met de drie SSH-secrets zichtbaar (zonder waarden).

### 2.2. Compilen

Nodig: **Node 22+** en **pnpm** (`npm install -g pnpm`).

**Backend** (draait op http://localhost:3000):

```sh
cd Backend
cp .env.example .env      # vul daarna minstens ADMIN_PASSWORD en SESSION_SECRET in
pnpm install
pnpm seed                 # maakt een testdatabase met demodata
pnpm dev
```

**Frontend** (draait op http://localhost:5173), in een tweede terminal:

```sh
cd Frontend
pnpm install
pnpm dev
```

Demo-logins na `pnpm seed`:

| Rol | Login |
|---|---|
| Admin | het `ADMIN_EMAIL` en `ADMIN_PASSWORD` uit `.env` |
| Vrijwilliger | code `075647` |

> 📷 **Afbeelding:** screenshot van twee terminals naast elkaar: links de backend (`pnpm dev`, poort 3000), rechts de frontend (poort 5173), plus de loginpagina van de app in de browser.

**Website bouwen voor productie:**

1. Zet het adres van de backend in `Frontend/.env.production` (`VITE_API_URL`, met `https://`).
2. `cd Frontend && pnpm build`
3. Upload de inhoud van `Frontend/dist/` naar de webserver (of laat GitHub dit automatisch doen, zie 2.1).

**Backend op de server:**

- In de hoofdmap: `npm run build` installeert de backend, `npm run serve` start hem.
- Belangrijke instellingen in `Backend/.env` op de server:

| Variabele | Waarvoor |
|---|---|
| `FRONTEND_URL` | Adres van de website (nodig voor CORS) |
| `SESSION_SECRET` | Lange willekeurige tekst, geheim houden |
| `DB_ENGINE` | `sqlite` of `mysql` (+ `DB_*` gegevens) |
| `ADMIN_EMAIL` / `ADMIN_PASSWORD` | Eerste admin-account |
| `SMTP_*`, `MAIL_FROM` | Versturen van mails |
| `TRUST_PROXY` | `1` achter Combell/nginx |

Zet het `.env`-bestand **nooit** op GitHub.

> 📷 **Afbeelding:** screenshot van een ingevuld `.env`-bestand met de geheime waarden onleesbaar gemaakt.

**Zonder code aan te passen** kan een admin in de app zelf: mailteksten, algemene instellingen, kleuren van de website, accounts, buggy's, merken, types en babytheken beheren.

> 📷 **Afbeelding:** screenshot van het admin-dashboard (`/admin`) met de menu-items voor instellingen, kleuren en mailtemplates aangeduid.

Meer technische details: [`README.md`](README.md), [`Backend/README.md`](Backend/README.md), [`Frontend/README.md`](Frontend/README.md). Openstaande taken: [`Backend/TASKS.md`](Backend/TASKS.md), [`Frontend/TASKS.md`](Frontend/TASKS.md).

---

## 3. Dankwoord

`<VUL AAN>`
