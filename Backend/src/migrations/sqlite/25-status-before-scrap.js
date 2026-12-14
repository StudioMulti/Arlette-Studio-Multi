// Where a buggy was before it was proposed for scrapping, so "keep it" sends it back there
export function up(db) {
  db.exec('ALTER TABLE buggies ADD COLUMN status_before_scrap TEXT');
}
