// Same as SQLite 27-drop-features.
export async function up(db) {
  await db.exec('DROP TABLE IF EXISTS buggy_features');
  await db.exec('DROP TABLE IF EXISTS features');
  await db.exec('DROP TABLE IF EXISTS feature_categories');
}
