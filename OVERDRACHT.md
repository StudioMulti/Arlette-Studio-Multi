# Overdracht – Arlette Buggytheek

## 1. Inleiding

Dit document is de overdracht van het project **Arlette Buggytheek**, een webapp om buggy's uit te lenen aan gezinnen.

De app heeft drie soorten gebruikers:

- **Vrijwilligers** loggen in met een code van 6 cijfers. Ze bekijken de catalogus en reserveren buggy's voor gezinnen.
- **Techniekers** loggen in met e-mail en wachtwoord. Ze werken in de Werkplaats: buggy's klaarzetten, meegeven, terugnemen, nakijken en herstellen. Ze zien geen prijzen en geen e-mailadressen van gezinnen.
- **Admins** loggen in met e-mail en wachtwoord. Ze kunnen alles: buggy's, merken, types, babytheken, accounts, bestellingen, privacyverzoeken, mailtemplates, instellingen en de kleuren van de website beheren.

Het project bestaat uit twee delen:

1. **Het ontwerp** in Figma (alle schermen en een klikbaar prototype).
2. **De app** zelf: de code staat op GitHub, de live versie draait op `buggytheek.brussels`.

---

## 2. Hoe gebruik je Figma?

### 2.1. Een Figma account aanmaken

1. Ga naar [figma.com/signup](https://www.figma.com/signup).
2. Registreer met je e-mailadres of je Google-account.
3. Kies het gratis **Starter**-plan. Dat volstaat om de file te bekijken en het prototype te gebruiken.

> 📷 **Afbeelding:** screenshot van de Figma-registratiepagina met het e-mailveld en de knop *Continue with Google* omcirkeld.

### 2.2. De file openen

1. Open de link naar de file: **`<FIGMA-LINK HIER>`**
2. Log in als dat gevraagd wordt.
3. De file heet **"Prototype Arlette FINAL"**.

> 📷 **Afbeelding:** screenshot van de geopende file, met de filenaam bovenaan omcirkeld.

Tip: klik bovenaan op het sterretje naast de naam, dan vind je de file later terug onder *Favorites*.

> 📷 **Afbeelding:** close-up van het sterretje naast de filenaam en waar *Favorites* in de linkerbalk van het startscherm staat.

### 2.3. Wat staat waar?

- **Links** zie je de lijst met *pages*. De schermen staan op de page **design**.
- In het **midden** staat het canvas met alle schermen (frames). Zoom met `Ctrl`/`Cmd` + scrollen, schuif met de spatiebalk ingedrukt + slepen.
- **Rechts** zie je de eigenschappen van wat je selecteert: kleuren, lettertypes, afmetingen.
- Herbruikbare onderdelen (knoppen, kaarten, invoervelden) zijn **components**. Pas je de hoofdcomponent aan, dan verandert het overal mee.

> 📷 **Afbeelding:** volledige screenshot van de Figma-interface met drie gekleurde kaders en labels: *Pages* (links), *Canvas* (midden), *Eigenschappen* (rechts).

### 2.4. Prototype starten

1. Ga naar de page **design**.
2. Klik rechtsboven op de **▶ Play**-knop (of druk `Shift + Space`).
3. Het prototype opent in een nieuw tabblad. Klik door de schermen zoals in de echte app.
4. Met de pijltjestoetsen ga je naar het volgende of vorige scherm. `R` start opnieuw.

> 📷 **Afbeelding:** screenshot rechtsboven in Figma met de ▶ Play-knop omcirkeld, en een tweede screenshot van het geopende prototype in de browser.

### 2.5. Toestemming vragen om te bewerken

Standaard kan je de file alleen **bekijken**. Om aan te passen:

1. Klik rechtsboven op **Share** of op het slotje / "Request to edit".
2. Er wordt een verzoek gestuurd naar de eigenaar van de file.
3. Na goedkeuring kan je de file bewerken.

> 📷 **Afbeelding:** screenshot van de knop *Share* / *Request to edit* rechtsboven, omcirkeld.

Wil je een eigen kopie zonder te wachten? Kies in het menu bij de filenaam **Duplicate to your drafts**. Je krijgt dan een eigen versie die je vrij kan aanpassen (wijzigingen gaan niet naar het origineel).

> 📷 **Afbeelding:** screenshot van het uitgeklapte menu bij de filenaam met *Duplicate to your drafts* gemarkeerd.

### 2.6. Project en pages aanmaken

- **Project**: in het Figma-startscherm, links bij je team, klik op **+ New project**. Sleep files in een project om ze te groeperen.
- **Page**: in een file, klik links naast *Pages* op **+**. Geef de page een duidelijke naam (bv. `design`, `archief`, `ideeën`).
- Kopieer een scherm naar een andere page met rechtsklik → **Move to page**.

> 📷 **Afbeelding:** twee screenshots: de knop *+ New project* in het startscherm, en de *+* naast *Pages* in een file.

### 2.7. Wat niet werd opgeleverd

- `<VUL AAN: schermen of flows die niet ontworpen werden>`
- Openstaande taken in de code staan in [`Backend/TASKS.md`](Backend/TASKS.md) en [`Frontend/TASKS.md`](Frontend/TASKS.md).

---

## 3. De app

- **Live website**: `<VUL AAN: https://buggytheek.brussels ?>`
- **Backend (API)**: `https://api.buggytheek.brussels`
- **Hosting**: Combell

### 3.1. GitHub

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

### 3.2. Compilen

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
3. Upload de inhoud van `Frontend/dist/` naar de webserver (of laat GitHub dit automatisch doen, zie 3.1).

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

Meer technische details: [`README.md`](README.md), [`Backend/README.md`](Backend/README.md), [`Frontend/README.md`](Frontend/README.md).

---

## 4. Dankwoord

`<VUL AAN>`
