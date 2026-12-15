// Same as SQLite 30-order-anonymised.
export async function up(db) {
  await db.exec('ALTER TABLE orders ADD COLUMN anonymised_at VARCHAR(30)');
}
