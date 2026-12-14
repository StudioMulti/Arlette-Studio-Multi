// "Staat" (Nieuw / Pre-loved) is dropped from the site
export function up(db) {
  db.exec('ALTER TABLE buggies DROP COLUMN is_new');
}
