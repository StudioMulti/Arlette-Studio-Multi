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

Op de afbeelding staat ook `VITE_API_URL`. Die secret wordt niet meer gebruikt en mag weg: het adres van de backend staat in `Frontend/.env.production`.

De **backend** gaat niet automatisch online, zie 2.4.

![GitHub Actions secrets](docs/overdracht/github-secrets.png)

### 2.2. Compilen

Nodig: **Node 22+** (npm zit erbij) en **Git**.

De commando's hieronder gebruiken npm. De technische README's gebruiken **pnpm**. Wie packages toevoegt of bijwerkt, volgt [`Backend/README.md`](Backend/README.md#package-manager), zodat de lockfiles gelijk blijven.

#### Backend lokaal (http://localhost:3000)

1. Kopieer het voorbeeldbestand: `cd Backend` en `cp .env.example .env`.
2. Vul `Backend/.env` in. Deze waarden zijn **verplicht**, anders start de server niet:

| Variabele | Lokaal | Live |
|---|---|---|
| `PORT` | `3000` | poort van de host |
| `NODE_ENV` | `development` | `production` |
| `BASE_URL` | `http://localhost:3000` | `https://api.buggytheek.brussels` |
| `FRONTEND_URL` | `http://localhost:5173` | adres van de website (meerdere: komma ertussen) |
| `ADMIN_EMAIL` | zelf kiezen | e-mailadres van de eerste admin |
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
| `DB_PATH` | plaats van de SQLite-database (standaard `data/data.db`), neem die mee in back-ups |
| `UPLOAD_DIR` | map voor foto's (standaard `data/uploads`), neem die mee in back-ups |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASSWORD`, `MAIL_FROM` | mails versturen. **Verplicht live**: anders krijgen medewerkers geen "wachtwoord vergeten"-mails |

2. Installeer de backend: `npm run build` in de hoofdmap van het project.
3. **Eerste keer**: voer in `Backend/` één keer `npm run seed` uit. Dat maakt de eerste admin-login aan (`ADMIN_EMAIL` en `ADMIN_PASSWORD` uit `.env`), samen met de standaarddata.
4. Start de server in `Backend/` met `node src/server.js`. Bij het opstarten werkt hij de database zelf bij (migraties).
5. Ruim de voorbeelddata op (zie hieronder).

> ⚠️ Voer `npm run seed` **nooit** opnieuw uit op de live server: het **wist alle gegevens** (buggy's, accounts, bestellingen) en zet de standaarddata terug.

> ⚠️ Gebruik `npm run serve` (hoofdmap) **niet** met echte gegevens. Dat script voert bij **elke start** eerst de seed uit en wist dus ook alles. Controleer welk startcommando bij de hosting is ingesteld: staat daar `npm run serve`, vervang het dan door `cd Backend && node src/server.js` vóór jullie echte gegevens invoeren.

**Voorbeelddata opruimen**, na de eerste seed en vóór het eerste echte gebruik:

- **Vrijwilligers**: verwijder de drie voorbeeldaccounts bij *Accounts*. Hun codes (`075647`, `381920`, `552013`) staan in de documentatie op GitHub, dus iedereen met toegang tot de code kan ermee inloggen.
- **Medewerker Arlette**: verwijder `technieker@example.com`. Dat account heeft hetzelfde wachtwoord als de eerste admin.
- **E-mailadres Arlette**: vul bij *Overzicht website → Instellingen* het echte adres in. Standaard staat er `info@arlette.example`, waardoor jullie geen mails over bestellingen krijgen.
- **Babytheken**: vervang bij *Overzicht website* de twee voorbeelden door de echte babytheken en hun e-mailadressen.
- **Bestellingen**: de gezinnen en bestellingen zijn verzonnen. Verwijder bij *Catalogusbeheer* de buggy's die eraan hangen en voeg ze opnieuw toe: met een buggy verdwijnen ook zijn bestellingen. Doe dit later niet meer met buggy's die echte bestellingen hebben.
- **Buggy's**: controleer status, zone en prijs van de overige buggy's.

Zet het `.env`-bestand **nooit** op GitHub.

![Ingevuld .env-bestand](docs/overdracht/env-bestand.png)

**Zonder code aan te passen** kan een admin in de app zelf: mailteksten, algemene instellingen, kleuren van de website, accounts, buggy's, merken, types, de filter "Type buggy" en babytheken beheren.

![Admin-dashboard](docs/overdracht/admin-dashboard.png)

![Instellingen en kleuren](docs/overdracht/website-instellingen.png)

![E-mails](docs/overdracht/website-emails.png)

Meer technische details: [`README.md`](README.md), [`Backend/README.md`](Backend/README.md), [`Frontend/README.md`](Frontend/README.md). Openstaande taken: [`Backend/TASKS.md`](Backend/TASKS.md), [`Frontend/TASKS.md`](Frontend/TASKS.md).

### 2.3. Back-ups

**Combell**, waar de live versie draait, maakt back-ups. De app zelf doet dat niet: verhuizen jullie naar een andere hosting, regel het daar dan opnieuw.

Controleer één keer in het controlepaneel van Combell of deze drie zaken in de back-up zitten, en hoe lang back-ups bewaard blijven:

| Wat | Waar |
|---|---|
| Database | SQLite: `Backend/data/data.db*` (alle bestanden die zo beginnen). MySQL: een export van de database. |
| Foto's | de map `UPLOAD_DIR` (standaard `Backend/data/uploads/`) |
| Instellingen van de server | `Backend/.env`. Bevat wachtwoorden, bewaar die dus veilig. |

- **Zelf een extra back-up maken (SQLite)**, bv. vóór een nieuwe versie: stop de server, kopieer de bestanden en start de server opnieuw. Kopiëren terwijl de server draait, kan een onvolledige back-up geven.
- **Terugzetten (SQLite)**: stop de server, verwijder `data.db*`, zet de bestanden en de foto's uit de back-up terug en start de server.
- Test het terugzetten één keer, vóór het echt nodig is.
- Zijn er na de back-up gegevens van een gezin gewist op hun vraag? Wis die na het terugzetten opnieuw.

### 2.4. Een nieuwe versie online zetten

1. Lees in [`CHANGELOG.md`](CHANGELOG.md) het stuk *Deployment* van de nieuwe versie.
2. Maak zelf een extra back-up (zie 2.3).
3. **Eerst de backend**: zet de nieuwe code op de server, voer `npm run build` uit in de hoofdmap en herstart de server (`node src/server.js` in `Backend/`, **niet** `npm run serve`).
4. Controleer of `https://api.buggytheek.brussels/api/health` het antwoord `{"status":"ok"}` geeft.
5. **Daarna de frontend**: zet de code op de branch `main`. GitHub zet de website dan zelf online. Op het tabblad *Actions* zie je of dat gelukt is.

---

## 3. Accounts en toegang

| Dienst | Waarvoor | Eigenaar en betaling |
|---|---|---|
| GitHub (StudioMulti) | code en automatisch online zetten | **[in te vullen]** |
| Combell | hosting van website en backend | **[in te vullen]** |
| Domeinnaam `buggytheek.brussels` | adres van de website en de API | **[in te vullen]** |
| Mailbox (SMTP) | mails versturen vanuit de app | **[in te vullen]** |

De inloggegevens krijg je apart, nooit via GitHub. Na de overdracht:

- Wijzig de wachtwoorden van al deze diensten. Pas bij een nieuw mailwachtwoord ook `SMTP_PASSWORD` aan in `Backend/.env` en herstart de server.
- Maak een nieuwe SSH-sleutel, zet die in de secret `SSH_KEY` (zie 2.1) en verwijder de oude van de server.
- Verwijder in de app en op GitHub de accounts van mensen die geen toegang meer nodig hebben.

---

## 4. Bekende beperkingen en privacy

**Wat de app zelf verwijdert**

- Afgeronde en geannuleerde verhuringen, met de gegevens van het gezin: na 24 maanden.
- Afgeschreven buggy's: na 14 dagen. Tot dan kan een admin dat ongedaan maken.

**Waar jullie op moeten letten**

- **Codes van vrijwilligers** werken als een wachtwoord, maar zijn maar 6 cijfers lang. Pogingen zijn beperkt per internetadres, niet over alle adressen samen. Verwijder accounts die niet meer gebruikt worden.
- **Excel- en JSON-bestanden** met gegevens van gezinnen blijven op de computer van de admin staan. Verwijder ze zodra de vraag is afgehandeld.
- **Gegevens van een gezin wissen** doe je bij de bestelling, onder *Privacyverzoek*. Dat wist ze niet uit verstuurde mails, serverlogs en back-ups.
- **Een buggy verwijderen** verwijdert ook zijn verhuurgeschiedenis.

**Nog te regelen door Arlette (GDPR)**

- een verwerkersovereenkomst met de hosting
- een register van verwerkingsactiviteiten
- een procedure voor datalekken
- nakijken of de tekst op `/privacy` klopt, vooral de rechtsgrond en de bewaartermijn

De volledige lijst voor ontwikkelaars, met voorgestelde oplossingen: "Security improvements" in [`Backend/TASKS.md`](Backend/TASKS.md) en "Open issues (GDPR / AVG)" in [`Frontend/TASKS.md`](Frontend/TASKS.md).

---

## 5. Hulp nodig?

- Contactpersoon bij problemen: **[in te vullen]**
- Beschikbaar tot: **[in te vullen]**
- Problemen met hosting, domeinnaam of mailbox: de klantendienst van Combell.

---

## 6. Dankwoord

Bedankt aan Arlette voor het vertrouwen en de fijne samenwerking. Jullie uitleg over de werking van de buggytheek, de vrijwilligers en de werkplaats heeft ons enorm geholpen om een app te bouwen die echt aansluit bij de praktijk.

Ook dank aan iedereen die tijdens het project feedback gaf en de app mee heeft getest. Dankzij jullie opmerkingen is de app een stuk duidelijker en gebruiksvriendelijker geworden.

We hopen dat de app het uitlenen van buggy's eenvoudiger maakt en dat hij nog lang veel gezinnen mag helpen. Veel succes ermee!
