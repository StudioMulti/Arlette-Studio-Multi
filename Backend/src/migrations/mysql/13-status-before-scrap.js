// Same as SQLite 25-status-before-scrap.
export async function up(db) {
  await db.exec('ALTER TABLE buggies ADD COLUMN status_before_scrap VARCHAR(20)');
}
