// Model is required now; the form's "Model" field is the buggy's name, so fill empty models with it
export function up(db) {
  db.exec("UPDATE buggies SET model = name WHERE TRIM(model) = ''");
}
