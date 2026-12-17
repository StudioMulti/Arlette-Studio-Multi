# Overdracht – Arlette Buggytheek

## 1. Inleiding

De app heeft drie soorten gebruikers:

- **Vrijwilligers** loggen in met een code van 6 cijfers. Ze bekijken de catalogus en reserveren buggy's voor gezinnen.
- **Medewerkers Arlette** loggen in met e-mail en wachtwoord. Ze werken in de Werkplaats: buggy's klaarzetten, meegeven, terugnemen, nakijken en herstellen. Ze zien geen prijzen en geen e-mailadressen van gezinnen.
- **Admins** loggen in met e-mail en wachtwoord. Ze kunnen alles: buggy's, merken, types, babytheken, accounts, bestellingen, privacyverzoeken, mailtemplates, instellingen en de kleuren van de website beheren.

De code staat op GitHub, de live versie draait op `buggytheek.brussels`.

---

## 2. De app

- **Live website**: `https://buggytheek.brussels`
- **Backend (API)**: `https://api.buggytheek.brussels`
- **Hosting**: Combell

### 2.1. GitHub

De code staat op **[github.com/StudioMulti/Arlette-Studio-Multi](https://github.com/StudioMulti/Arlette-Studio-Multi)**.

Structuur:

| Map | Inhoud |
|---|---|
| `Frontend/` | De website (React, TypeScript, Vite) |
| `Backend/` | De server en database (Node, Express, SQLite of MySQL) |
| `README.md` | Technische uitleg voor ontwikkelaars |
| `CHANGELOG.md` | Wat er in elke versie zit |

Toegang krijgen:

1. De repository hoort bij het GitHub-account **StudioMulti**. De inloggegevens krijg je apart.
2. Log in en wijzig meteen het e-mailadres en het wachtwoord naar die van jullie, en zet tweestapsverificatie aan (*Settings → Password and authentication*).
3. Extra mensen (bv. een ontwikkelaar) voeg je toe via *Settings → Collaborators* van de repository, zonder de login te delen.

![GitHub-repository](docs/overdracht/github-repo.png)

Automatisch online zetten: bij elke wijziging in `Frontend/` op de branch `main` bouwt GitHub de website en zet ze op de server (`.github/workflows/deploy.yml`). Daarvoor zijn deze **secrets** nodig in *Settings → Secrets and variables → Actions*:

- `SSH_HOST`, `SSH_USERNAME`, `SSH_KEY` (toegang tot de Combell-server)

![GitHub Actions secrets](docs/overdracht/github-secrets.png)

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
| Medewerker Arlette | `technieker@example.com`, zelfde wachtwoord als de admin |
| Vrijwilliger | code `075647` |

![Backend en frontend lokaal](docs/overdracht/lokaal-opstarten.png)

#### Website bouwen voor productie

1. Zet het adres van de live backend in `Frontend/.env.production`: `VITE_API_URL="https://api.buggytheek.brussels"`.
2. `cd Frontend`, `npm install`, `npm run build`.
3. Upload de inhoud van `Frontend/dist/` naar de webserver (of laat GitHub dit automatisch doen, zie 2.1). Het bestand `.htaccess` moet mee: dat zorgt dat links zoals `/catalogus` werken.

`VITE_API_URL` is niet geheim: het komt in de publieke websitecode terecht.

#### Backend op de server

1. Zet `Backend/.env` op de server (zie tabel hierboven, kolom *Live*), plus:

| Variabele | Waarvoor |
|---|---|
| `TRUST_PROXY` | `1` achter Combell/nginx |
| `DB_ENGINE` | `sqlite` (standaard) of `mysql` met `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME`. De MySQL-database moet al bestaan. |
| `UPLOAD_DIR` | map voor foto's (standaard `data/uploads`), neem die mee in back-ups |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASSWORD`, `MAIL_FROM` | mails versturen. **Verplicht live**: anders krijgen medewerkers geen "wachtwoord vergeten"-mails |

2. In de hoofdmap van het project: `npm run build` installeert de backend, `npm run serve` start hem.
3. **Eerste keer**: voer in `Backend/` één keer `npm run seed` uit. Dat maakt de eerste admin-login aan (`ADMIN_EMAIL` en `ADMIN_PASSWORD` uit `.env`), samen met de standaarddata.
4. Daarna werkt de server de database bij het opstarten zelf bij (migraties).

> ⚠️ Voer `npm run seed` **nooit** opnieuw uit op de live server: het **wist alle gegevens** (buggy's, accounts, bestellingen) en zet de standaarddata terug.

Zet het `.env`-bestand **nooit** op GitHub.

![Ingevuld .env-bestand](docs/overdracht/env-bestand.png)

**Zonder code aan te passen** kan een admin in de app zelf: mailteksten, algemene instellingen, kleuren van de website, accounts, buggy's, merken, types, de filter "Type buggy" en babytheken beheren.

![Admin-dashboard](docs/overdracht/admin-dashboard.png)

![Instellingen en kleuren](docs/overdracht/website-instellingen.png)

![E-mails](docs/overdracht/website-emails.png)

Meer technische details: [`README.md`](README.md), [`Backend/README.md`](Backend/README.md), [`Frontend/README.md`](Frontend/README.md). Openstaande taken: [`Backend/TASKS.md`](Backend/TASKS.md), [`Frontend/TASKS.md`](Frontend/TASKS.md).

---

## 3. Dankwoord

Bedankt aan Arlette voor het vertrouwen en de fijne samenwerking. Jullie uitleg over de werking van de buggytheek, de vrijwilligers en de werkplaats heeft ons enorm geholpen om een app te bouwen die echt aansluit bij de praktijk.

Ook dank aan iedereen die tijdens het project feedback gaf en de app mee heeft getest. Dankzij jullie opmerkingen is de app een stuk duidelijker en gebruiksvriendelijker geworden.

We hopen dat de app het uitlenen van buggy's eenvoudiger maakt en dat hij nog lang veel gezinnen mag helpen. Veel succes ermee!
