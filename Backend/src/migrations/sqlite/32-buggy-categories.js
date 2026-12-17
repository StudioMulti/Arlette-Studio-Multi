import { DEFAULT_CATEGORIES } from '../../constants/buggy.js';

// "Type buggy" (catalogue filter): an admin-managed list, several per buggy. Until now only a
// plooibuggy matched one of these options, so only those buggies get one here.
export function up(db) {
  db.exec(`
    CREATE TABLE buggy_categories (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL UNIQUE COLLATE NOCASE,
      filter_key TEXT NOT NULL UNIQUE
    );
    CREATE TABLE buggy_category_links (
      buggy_id INTEGER NOT NULL REFERENCES buggies(id) ON DELETE CASCADE,
      category_id INTEGER NOT NULL REFERENCES buggy_categories(id) ON DELETE RESTRICT,
      PRIMARY KEY (buggy_id, category_id)
    );
    CREATE INDEX buggy_category_links_category ON buggy_category_links(category_id);
  `);
  const insert = db.prepare('INSERT INTO buggy_categories (name, filter_key) VALUES (?, ?)');
  for (const { name, key } of DEFAULT_CATEGORIES) insert.run(name, key);
  db.exec(`
    INSERT INTO buggy_category_links (buggy_id, category_id)
    SELECT b.id, c.id FROM buggies b
    JOIN buggy_types t ON t.id = b.type_id AND t.name = 'plooibuggy' COLLATE NOCASE
    JOIN buggy_categories c ON c.filter_key = 'plooibuggy'
  `);
}
