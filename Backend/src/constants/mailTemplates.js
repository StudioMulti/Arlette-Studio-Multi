// The rental-flow mails. Admins edit subject and body ("Overzicht Website" → E-mails); what they save is
// stored in the `mailTemplates` setting, keyed like below. A template never saved uses its default here.
// Admins also pick who receives each mail.
// {naam} in a text is replaced when the mail is sent; only the placeholders of the template's group are allowed.
//
// Flow: Arlette supplies the buggy to the babytheek of the volunteer who ordered; the klant gets it there.

/** Placeholder → what it holds, per group. */
export const PLACEHOLDERS = {
  order: {
    reservering: 'Nummer van de reservatie',
    klant: 'Naam van de klant',
    email: 'E-mailadres van de klant',
    telefoon: 'Telefoonnummer van de klant',
    babytheek: 'Naam van de babytheek',
    babytheekAdres: 'Adres van de babytheek',
    vrijwilliger: 'Vrijwilliger die de reservatie maakte',
    totaal: 'Totaalprijs',
    datum: 'Datum waarop de reservatie gemaakt is',
    buggies: 'Elke gereserveerde buggy met periode en prijs, onder elkaar',
  },
  rental: {
    reservering: 'Nummer van de reservatie',
    klant: 'Naam van de klant',
    email: 'E-mailadres van de klant',
    telefoon: 'Telefoonnummer van de klant',
    babytheek: 'Naam van de babytheek',
    babytheekAdres: 'Adres van de babytheek',
    buggy: 'Naam van de buggy',
    code: 'Code van de buggy',
    startdatum: 'Eerste dag van de huur',
    einddatum: 'Laatste dag van de huur',
  },
};

/** The reservation overview in both order mails. */
export const OVERVIEW = '## Reservatie #{reservering} van {datum}\n'
  + 'Babytheek: {babytheek}, {babytheekAdres}\nVrijwilliger: {vrijwilliger}\nKlant: {klant}, {email}, {telefoon}\n\n'
  + '### Buggies\n{buggies}\n\n**Totaal: {totaal}**';

/** Who can receive a mail. */
export const RECIPIENTS = ['klant', 'babytheek', 'arlette'];

/** In page order. `to`: who receives it by default (admins can change it; none = not sent). */
export const MAIL_TEMPLATES = [
  {
    key: 'order_klant', group: 'order', moment: 'Reservatie gemaakt', to: ['klant'],
    subject: 'Bevestiging reservatie #{reservering}',
    body: 'Beste {klant},\n\nWe hebben je reservatie goed ontvangen. Hieronder vind je een overzicht.\n\n'
      + `${OVERVIEW}\n\n`
      + 'Dit overzicht is geen factuur. Je hoort van {babytheek} wanneer je de buggy kunt ophalen.\n\nArlette',
  },
  {
    key: 'order_staff', group: 'order', moment: 'Reservatie gemaakt', to: ['babytheek', 'arlette'],
    subject: 'Nieuwe reservatie #{reservering} ({babytheek})',
    body: `Nieuwe reservatie #{reservering} via {vrijwilliger} voor {klant} ({email}, {telefoon}).\n\n${OVERVIEW}`,
  },
  {
    key: 'klaar_klant', group: 'rental', moment: 'Klaar om opgehaald te worden', to: ['klant'],
    subject: 'Je buggy wordt klaargezet',
    body: 'Beste {klant},\n\nDe buggy {buggy} ({code}) is klaargemaakt en gaat binnenkort naar {babytheek}. '
      + 'Je hoort van de babytheek wanneer je hem kunt ophalen.\n\nArlette',
  },
  {
    key: 'klaar_babytheek', group: 'rental', moment: 'Klaar om opgehaald te worden', to: ['babytheek'],
    subject: 'Buggy {code} staat klaar bij Arlette',
    body: 'De buggy {buggy} ({code}) voor {klant} (reservatie #{reservering}) staat klaar om opgehaald te worden bij Arlette.',
  },
  {
    key: 'opgehaald_klant', group: 'rental', moment: 'Opgehaald', to: ['klant'],
    subject: 'Je buggy is onderweg naar {babytheek}',
    body: 'Beste {klant},\n\nDe buggy {buggy} ({code}) is opgehaald bij Arlette en gaat naar {babytheek} ({babytheekAdres}). '
      + 'Je huurperiode loopt van {startdatum} tot {einddatum}.\n\nVeel plezier!\nArlette',
  },
  {
    key: 'opgehaald_staff', group: 'rental', moment: 'Opgehaald', to: ['babytheek', 'arlette'],
    subject: 'Buggy {code} is vertrokken bij Arlette',
    body: 'De buggy {buggy} ({code}) is opgehaald voor {klant} (reservatie #{reservering}). Verwachte terugkeer: {einddatum}.',
  },
  {
    key: 'terug_klant', group: 'rental', moment: 'Terug bij Arlette', to: ['klant'],
    subject: 'Je buggy is terug bij Arlette',
    body: 'Beste {klant},\n\nDe buggy {buggy} ({code}) is goed terug bij Arlette. Bedankt om hem te gebruiken!\n\nArlette',
  },
  {
    key: 'terug_staff', group: 'rental', moment: 'Terug bij Arlette', to: ['babytheek', 'arlette'],
    subject: 'Buggy {code} is terug bij Arlette',
    body: 'De buggy {buggy} ({code}) van {klant} (reservatie #{reservering}) is terug bij Arlette en wordt geïnspecteerd.',
  },
  {
    key: 'released_babytheek', group: 'rental', moment: 'Inspectie OK', to: ['babytheek'],
    subject: 'Buggy {code} is goedgekeurd',
    body: 'De buggy {buggy} ({code}) is na de uitlening aan {klant} gekeurd en in orde.',
  },
  {
    key: 'geannuleerd_klant', group: 'rental', moment: 'Geannuleerd', to: ['klant'],
    subject: 'Je reservatie van buggy {code} is geannuleerd',
    body: 'Beste {klant},\n\nDe reservatie van de buggy {buggy} ({code}) van {startdatum} tot {einddatum} is geannuleerd. '
      + 'Vragen? Neem contact op met {babytheek}.\n\nArlette',
  },
  {
    key: 'geannuleerd_staff', group: 'rental', moment: 'Geannuleerd', to: ['babytheek', 'arlette'],
    subject: 'Reservatie buggy {code} geannuleerd',
    body: 'De reservatie #{reservering} van de buggy {buggy} ({code}) voor {klant} ({startdatum} tot {einddatum}) is geannuleerd.',
  },
];
