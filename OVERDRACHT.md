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

Nodig: **Node 22+** (npm zit erbij) en **Git**.

#### Backend lokaal (http://localhost:3000)

1. Kopieer het voorbeeldbestand: `cd Backend` en `cp .env.example .env`.
2. Vul `Backend/.env` in. Deze waarden zijn **verplicht**, anders start de server niet:

| Variabele | Lokaal | Live |
|---|---|---|
| `PORT` | `3000` | poort van de host |
| `NODE_ENV` | `development` | `production` |
| `BASE_URL` | `http://localhost:3000` | `https://api.buggytheek.brussels` |
| `FRONTEND_URL` | `http://localhost:5173` | adres van de website (meerdere: komma ertussen) |
| `ADMIN_PASSWORD` | zelf kiezen | nodig voor `npm run seed` |

3. Installeer en start:

```sh
npm install
npm run seed              # maakt de database + standaarddata
npm run dev
```

De database (`Backend/data/data.db`) en geüploade foto's (`Backend/data/uploads/`) worden automatisch aangemaakt. Opnieuw beginnen: stop de server, verwijder `Backend/data/data.db*` en voer `npm run seed` opnieuw uit.

#### Frontend lokaal (http://localhost:5173)

1. In een tweede terminal: `cd Frontend` en `cp .env.example .env`.
2. Zet in `Frontend/.env` het adres van de backend: `VITE_API_URL=http://localhost:3000` (zonder `/api` op het einde).
3. Installeer en start:

```sh
npm install
npm run dev
```

Na een wijziging aan `VITE_API_URL` moet je `npm run dev` opnieuw starten.

Standaard-logins na `npm run seed`:

| Rol | Login |
|---|---|
| Admin | het `ADMIN_EMAIL` en `ADMIN_PASSWORD` uit `.env` |
| Technieker | `technieker@example.com`, zelfde wachtwoord als de admin |
| Vrijwilliger | code `075647` |

> 📷 **Afbeelding:** screenshot van twee terminals naast elkaar: links de backend (`npm run dev`, poort 3000), rechts de frontend (poort 5173), plus de loginpagina van de app in de browser.

#### Website bouwen voor productie

1. Zet het adres van de live backend in `Frontend/.env.production`: `VITE_API_URL="https://api.buggytheek.brussels"`.
2. `cd Frontend`, `npm install`, `npm run build`.
3. Upload de inhoud van `Frontend/dist/` naar de webserver (of laat GitHub dit automatisch doen, zie 2.1). Het bestand `.htaccess` moet mee: dat zorgt dat links zoals `/catalogus` werken.

`VITE_API_URL` is niet geheim: het komt in de publieke websitecode terecht.

#### Backend op de server

1. Zet `Backend/.env` op de server (zie tabel hierboven, kolom *Live*), plus:

| Variabele | Waarvoor |
|---|---|
| `TRUST_PROXY` | `1` achter Combell/nginx (nooit `true`) |
| `DB_ENGINE` | `sqlite` (standaard) of `mysql` met `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME`. De MySQL-database moet al bestaan. |
| `UPLOAD_DIR` | map voor foto's (standaard `data/uploads`), neem die mee in back-ups |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASSWORD`, `MAIL_FROM` | mails versturen. **Verplicht live**: anders krijgen medewerkers geen "wachtwoord vergeten"-mails |

2. In de hoofdmap van het project: `npm run build` installeert de backend, `npm run serve` start hem.
3. **Eerste keer**: voer in `Backend/` één keer `npm run seed` uit. Dat maakt de eerste admin-login aan (`ADMIN_EMAIL` en `ADMIN_PASSWORD` uit `.env`), samen met de standaarddata.
4. Daarna werkt de server de database bij het opstarten zelf bij (migraties).

> ⚠️ Voer `npm run seed` **nooit** opnieuw uit op de live server: het **wist alle gegevens** (buggy's, accounts, bestellingen) en zet de standaarddata terug.

Zet het `.env`-bestand **nooit** op GitHub.

> 📷 **Afbeelding:** screenshot van een ingevuld `.env`-bestand met de geheime waarden onleesbaar gemaakt.

**Zonder code aan te passen** kan een admin in de app zelf: mailteksten, algemene instellingen, kleuren van de website, accounts, buggy's, merken, types en babytheken beheren.

> 📷 **Afbeelding:** twee screenshots: (1) het admin-dashboard (`/admin`) met de knop *Aanpassen* bij de instellingen omcirkeld; (2) de pagina *Overzicht website* (`/admin/website`) waar die knop naartoe leidt, met de onderdelen voor instellingen, kleuren en *E-mails* aangeduid (eventueel een full-page screenshot, de pagina is lang).

Meer technische details: [`README.md`](README.md), [`Backend/README.md`](Backend/README.md), [`Frontend/README.md`](Frontend/README.md). Openstaande taken: [`Backend/TASKS.md`](Backend/TASKS.md), [`Frontend/TASKS.md`](Frontend/TASKS.md).

---

## 3. Dankwoord

`<VUL AAN>`
