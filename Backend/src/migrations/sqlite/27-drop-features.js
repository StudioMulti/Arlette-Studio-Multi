// Kenmerken are dropped from the site: the wizard became Build your buggy (catalogue filters)
export function up(db) {
  db.exec(`
    DROP TABLE IF EXISTS buggy_features;
    DROP TABLE IF EXISTS features;
    DROP TABLE IF EXISTS feature_categories;
  `);
}
