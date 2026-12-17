// {bon} is split into separate placeholders; saved texts get the same overview spelled out.
export const BON = 'Reservatie #{reservering} van {datum}\nBabytheek: {babytheek}, {babytheekAdres}\n'
  + 'Vrijwilliger: {vrijwilliger}\nKlant: {klant}, {email}, {telefoon}\n\n{buggies}\n\nTotaal: {totaal}';

/** Stored mailTemplates JSON with {bon} replaced; null when unchanged. */
export function splitBon(json) {
  const saved = JSON.parse(json);
  let changed = false;
  for (const t of Object.values(saved)) {
    for (const field of ['subject', 'body']) {
      if (t[field]?.includes('{bon}')) {
        t[field] = t[field].replaceAll('{bon}', field === 'body' ? BON : '');
        changed = true;
      }
    }
  }
  return changed ? JSON.stringify(saved) : null;
}

export function up(db) {
  const row = db.prepare("SELECT value FROM settings WHERE `key` = 'mailTemplates'").get();
  const next = row && splitBon(row.value);
  if (next) db.prepare("UPDATE settings SET value = ? WHERE `key` = 'mailTemplates'").run(next);
}
