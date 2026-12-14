// Same as SQLite 28-drop-is-new.
export async function up(db) {
  await db.exec('ALTER TABLE buggies DROP COLUMN is_new');
}
