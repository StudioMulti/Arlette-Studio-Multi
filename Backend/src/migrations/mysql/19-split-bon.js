import { splitBon } from '../sqlite/31-split-bon.js';

// Same as SQLite 31-split-bon.
export async function up(db) {
  const row = await db.get("SELECT value FROM settings WHERE `key` = 'mailTemplates'");
  const next = row && splitBon(row.value);
  if (next) await db.run("UPDATE settings SET value = ? WHERE `key` = 'mailTemplates'", next);
}
