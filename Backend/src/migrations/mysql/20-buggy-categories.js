import { DEFAULT_CATEGORIES } from '../../constants/buggy.js';

const TABLE = 'ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci';

// Same as SQLite 32-buggy-categories. MySQL DDL auto-commits, so every step is rerunnable.
export async function up(db) {
  await db.exec(`
    CREATE TABLE IF NOT EXISTS buggy_categories (
      id INT AUTO_INCREMENT PRIMARY KEY,
      name VARCHAR(255) NOT NULL UNIQUE,
      filter_key VARCHAR(100) NOT NULL UNIQUE
    ) ${TABLE}
  `);
  await db.exec(`
    CREATE TABLE IF NOT EXISTS buggy_category_links (
      buggy_id INT NOT NULL,
      category_id INT NOT NULL,
      PRIMARY KEY (buggy_id, category_id),
      FOREIGN KEY (buggy_id) REFERENCES buggies(id) ON DELETE CASCADE,
      FOREIGN KEY (category_id) REFERENCES buggy_categories(id) ON DELETE RESTRICT
    ) ${TABLE}
  `);
  for (const { name, key } of DEFAULT_CATEGORIES) {
    await db.run('INSERT IGNORE INTO buggy_categories (name, filter_key) VALUES (?, ?)', name, key);
  }
  await db.run(`
    INSERT IGNORE INTO buggy_category_links (buggy_id, category_id)
    SELECT b.id, c.id FROM buggies b
    JOIN buggy_types t ON t.id = b.type_id AND t.name = 'plooibuggy'
    JOIN buggy_categories c ON c.filter_key = 'plooibuggy'
  `);
}
