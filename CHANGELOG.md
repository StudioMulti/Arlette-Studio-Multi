# Changelog

All notable changes to this project are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

## [1.2.2] - 2026-12-17

### Fixed

- "Overzicht website", "E-mails": the "Standaardtekst terugzetten" button is wide enough for its label.
- The root `serve` script no longer runs the seed, so a start no longer clears the database.

### Deployment

- A push to `main` that changes `Frontend/` deploys the frontend automatically.
- Backend: no code changes. If the server starts with `npm run serve`, update the root `package.json` there **before the next restart**: the old version clears the database.

## [1.2.1] - 2026-12-17

### Fixed

- "Werkplaats": the search bar has the theme's blue border, like the other input fields.

### Deployment

- Only the frontend changed since 1.2.0. A push to `main` that changes `Frontend/` deploys the frontend automatically.

## [1.2.0] - 2026-12-17

### Added

- Admins manage the options of the "Type buggy" filter in "Overzicht website" (add, rename, delete). In the buggy form you tick every type that applies to a buggy. Until now only "Plooibuggy" ever matched a buggy.
- The Excel export of the buggies has a "Type buggy" column.
- Buggy page: click a small photo to swap it with the big one.

### Changed

- The "Onderdeel" filter follows the list under "Types", so added and renamed types show up in it. Until now its four options were fixed.
- The warning about unsaved changes names what is not saved yet, in "Overzicht website" and "Mijn account".
- "Overzicht website": the save and cancel buttons are centred below "Instellingen" and "Kleuren", because they apply to both.

### Fixed

- "Overzicht website" no longer warns about unsaved changes after saving the settings or colours.

### Deployment

- **Deploy the backend before the frontend.** Without the new backend, the buggy filters and the buggy form of the new frontend break. A push to `main` that changes `Frontend/` deploys the frontend automatically.
- The backend runs one new migration when it starts: it creates the "Type buggy" list and ticks "Plooibuggy" on every existing plooibuggy. The MySQL version of this migration has not been run yet; SQLite is tested.
- After the update, tick "Type buggy" on the other buggies. Until then they only show up without that filter.

### Known limitations

- The root `serve` script still runs the seed, which **clears the database at every start**. It must be changed before real data is kept.
- Some buggies in the seed data have the colour "zwart" or "rood", which the app does not accept. Saving such a buggy only works after picking another colour.
- "Bouw je buggy" always shows the same six types; types an admin adds are only in the catalogue filter.

## [1.1.0] - 2026-12-17

### Added

- Admins can export all buggies to Excel (no rental or family data).
- "Gezinnen" page for admins (`/admin/gezinnen`): look up families, grouped by email address, and export one family's data to Excel.
- Email editor with bold, italic and headings. Emails are now sent as HTML, with a plain text version.
- Email texts: `{datum}` and `{buggies}` replace `{bon}`. Saved texts that use `{bon}` are converted automatically.
- Seed data: the real buggy inventory, with a photo per model.
- [OVERDRACHT.md](OVERDRACHT.md), the handover document for the client.

### Changed

- The website, error messages and default emails address people informally (je/jij).
- "Bouw uw buggy" is now "Bouw je buggy", at `/bouw-je-buggy`. The old address no longer works.
- Searching buggies matches every word separately, so an ID, name and brand can be combined ("Bugaboo ONBUG001").
- Buggy overview: the cards in grid view have the same background as in list view, the zone filter moved under "Meer filters", and the title above the list is gone.
- Secondary buttons have a cream background, and primary buttons a white border on hover.
- The logo in the catalogue banner lines up with the left edge of the page.

### Fixed

- The status filter in the buggy overview works for every status, and "Afgeschreven" shows the real number of scrapped buggies.

### Deployment

- **Deploy the backend before the frontend.** The "Gezinnen" page needs a new endpoint. A push to `main` that changes `Frontend/` deploys the frontend automatically.
- The backend runs one new migration when it starts (`{bon}` in saved email texts).
- Email texts and selling points that an admin saved keep their own wording, so they may still say "u".

### Known limitations

- The root `serve` script runs the seed, which **clears the database and fills it with the seed data at every start**. It must be changed before real data is kept.

## [1.0.0] - 2026-12-16

First release.

### What the app does

**Volunteers** (`vrijwilliger`, log in with a 6-digit code)

- Browse the available buggies with filters, or let "Bouw uw buggy" pick the filters from the type of buggy and the child's age.
- See the details, price per day and matching parts ("past met") of a buggy.
- Reserve one or more buggies for a family in one order. The backend calculates the price.

**Techniekers** (`technieker`, log in with email and password)

- Work through the Werkplaats: check new buggies, prepare reservations, hand buggies over, take them back, inspect them, and tick off repair and cleaning.
- Propose to scrap a buggy. Only an admin can confirm it.
- Add and edit buggies and their photos, and print the buggy passport (the checklist per buggy type).
- Never see prices or a family's email address.

**Admins** (`admin`, log in with email and password)

- Do everything in the Werkplaats, plus cancel a rental before pickup and scrap a buggy. Scrapping can be undone for 14 days, then the buggy is deleted.
- Browse the catalogue and place orders.
- Manage buggies, brands, buggy types with their passport checklists, babytheken, and the accounts of volunteers, techniekers and admins.
- Manage the rental settings (buffer, longest period, minimum price), the website colours, the selling points on the product page, and the text and recipients of the emails.

The app emails the family, Arlette and the babytheek about an order. [Backend/README.md](Backend/README.md#mails) lists who gets which email.

The lists below cover only the last changes before this release.

### Added

- "Mijn account" page (`/account`), opened from the name in the header. Everyone can change their own name and photo. Admins and techniekers can also change their email and password, after entering their current password. A new password logs the account out on other devices.
- "Wachtwoord vergeten" for admins and techniekers: an emailed link to set a new password. It works once, expires after one hour, and logs the account out everywhere.
- Order page for admins (`/admin/bestellingen/:id`), to answer privacy requests from families: view, download, correct or erase their name, email and phone number. Erasing is only possible once every rental in the order is finished or cancelled. Rentals and prices are kept.
- Werkplaats: admins get a link from each rental to its order, and a "Historiek" tab with returned, finished and cancelled rentals.
- Demo data: a product photo for each buggy, and portraits for the admin and the volunteers.

### Changed

- The privacy page now has a part for families and a separate part for people who log in. It also describes password resets, erasing data and who sees what.
- An order whose personal data was erased no longer sends emails.

### Fixed

- Too many attempts now answers `429 TOO_MANY_REQUESTS` instead of `401`, which clients read as "logged out".
- The forms on "Mijn account" no longer show a general error next to the error under the field.

### Security

- Rate limits can count each visitor behind a reverse proxy. This needs `TRUST_PROXY` on the server; without it, all visitors share the proxy's limit.
- Staff logins, password changes and password reset emails are also limited per account or email address, so spreading attempts over many IP addresses does not get around the limit.
- The login and "Wachtwoord vergeten" no longer reveal, through their answer or response time, whether a staff email address has an account.
- Only a hash of the password reset token is stored.
- Updated `cross-spawn` and `minimatch`, used by the frontend's development tools, to patched versions.

### Deployment

- **Deploy the backend before the frontend.** The new pages need the new endpoints. A push to `main` that changes `Frontend/` deploys the frontend automatically (`.github/workflows/deploy.yml`).
- The backend runs its new database migrations when it starts.
- Set `SMTP_HOST` in production, otherwise password reset emails are only printed to the console. The links in them use the first address in `FRONTEND_URL`.

### Known limitations

- The root `serve` script runs the seed, which **clears the database and fills it with demo data at every start**. It must be changed before real data is kept.
- Known security and privacy issues are still open. They are listed in "13. Security improvements (open)" in [Backend/TASKS.md](Backend/TASKS.md) and "Open issues (GDPR / AVG)" in [Frontend/TASKS.md](Frontend/TASKS.md).
