// Same as SQLite 26-model-required.
export async function up(db) {
  await db.exec("UPDATE buggies SET model = name WHERE TRIM(model) = ''");
}
