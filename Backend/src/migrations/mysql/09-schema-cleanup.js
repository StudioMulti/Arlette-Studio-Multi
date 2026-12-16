import { missingTypesAndBrands, compatiblePairs } from '../sqlite/21-schema-cleanup.js';

const TABLE = 'ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci';

// Generated FK name of a column
async function foreignKey(db, table, column) {
  const row = await db.get(`
    SELECT CONSTRAINT_NAME AS name FROM information_schema.KEY_COLUMN_USAGE
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND COLUMN_NAME = ? AND REFERENCED_TABLE_NAME IS NOT NULL
  `, table, column);
  return row?.name;
}

const hasColumn = async (db, table, column) => !!(await db.get(`
  SELECT 1 AS x FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND COLUMN_NAME = ?
`, table, column));

const hasIndex = async (db, table, name) => !!(await db.get(`
  SELECT 1 AS x FROM information_schema.STATISTICS
  WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND INDEX_NAME = ?
`, table, name));

// Same as SQLite 21-schema-cleanup. FK columns are indexed by MySQL itself.
// MySQL DDL auto-commits, so every step is rerunnable.
export async function up(db) {
  if (await hasColumn(db, 'buggies', 'type')) await migrateBuggies(db);
  if (await hasColumn(db, 'rentals', 'volunteer_id')) await migrateRentals(db);
  if (!(await foreignKey(db, 'rentals', 'order_id'))) {
    await db.exec('ALTER TABLE rentals ADD FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE');
  }

  const indexes = [
    ['rentals', 'rentals_buggy_status', 'buggy_id, status'],
    ['rentals', 'rentals_status', 'status'],
    ['buggies', 'buggies_status', 'status'],
    ['sessions', 'sessions_expires_at', 'expires_at'],
  ];
  for (const [table, name, cols] of indexes) {
    if (!(await hasIndex(db, table, name))) await db.exec(`CREATE INDEX ${name} ON ${table}(${cols})`);
  }
}

async function migrateBuggies(db) {
  const buggies = await db.all('SELECT id, type, brand, compatible_with FROM buggies');
  const { newTypes, newBrands } = missingTypesAndBrands(
    buggies, await db.all('SELECT name, prefix FROM buggy_types'), await db.all('SELECT name, short FROM brands'),
  );
  for (const t of newTypes) await db.run('INSERT INTO buggy_types (name, prefix) VALUES (?, ?)', t.name, t.prefix);
  for (const b of newBrands) await db.run('INSERT INTO brands (name, short) VALUES (?, ?)', b.name, b.short);

  if (!(await hasColumn(db, 'buggies', 'type_id'))) {
    await db.exec('ALTER TABLE buggies ADD COLUMN type_id INT, ADD COLUMN brand_id INT');
  }
  await db.exec('DROP TABLE IF EXISTS buggy_compatibility');
  await db.exec(`
    UPDATE buggies JOIN buggy_types t ON t.name = buggies.type SET buggies.type_id = t.id;
    UPDATE buggies JOIN brands b ON b.name = buggies.brand SET buggies.brand_id = b.id;
    ALTER TABLE buggies MODIFY type_id INT NOT NULL, MODIFY brand_id INT NOT NULL
  `);
  if (!(await foreignKey(db, 'buggies', 'type_id'))) {
    await db.exec(`
      ALTER TABLE buggies
        ADD FOREIGN KEY (type_id) REFERENCES buggy_types(id) ON DELETE RESTRICT,
        ADD FOREIGN KEY (brand_id) REFERENCES brands(id) ON DELETE RESTRICT
    `);
  }
  await db.exec(`
    CREATE TABLE buggy_compatibility (
      buggy_id INT NOT NULL,
      other_id INT NOT NULL,
      PRIMARY KEY (buggy_id, other_id),
      CHECK (buggy_id <> other_id),
      FOREIGN KEY (buggy_id) REFERENCES buggies(id) ON DELETE CASCADE,
      FOREIGN KEY (other_id) REFERENCES buggies(id) ON DELETE CASCADE
    ) ${TABLE}
  `);
  for (const [a, b] of compatiblePairs(buggies)) {
    await db.run('INSERT IGNORE INTO buggy_compatibility (buggy_id, other_id) VALUES (?, ?)', a, b);
  }
  await db.exec('ALTER TABLE buggies DROP COLUMN type, DROP COLUMN brand, DROP COLUMN compatible_with');
}

async function migrateRentals(db) {
  // Legacy rentals without an order get one of their own
  for (const r of await db.all('SELECT * FROM rentals WHERE order_id IS NULL')) {
    const { id } = await db.run(`
      INSERT INTO orders (volunteer_id, babytheek_id, contact_name, email, phone, total_price, created_at)
      VALUES (?, (SELECT babytheek_id FROM users WHERE id = ?), ?, ?, ?, ?, ?)
    `, r.volunteer_id, r.volunteer_id, r.contact_name, r.email, r.phone, r.price, r.created_at);
    await db.run('UPDATE rentals SET order_id = ? WHERE id = ?', id, r.id);
  }

  const fk = await foreignKey(db, 'rentals', 'volunteer_id');
  if (fk) await db.exec(`ALTER TABLE rentals DROP FOREIGN KEY \`${fk}\``);
  // MySQL refuses MODIFY on an FK column
  const orderFk = await foreignKey(db, 'rentals', 'order_id');
  if (orderFk) await db.exec(`ALTER TABLE rentals DROP FOREIGN KEY \`${orderFk}\``);
  await db.exec(`
    ALTER TABLE rentals DROP COLUMN volunteer_id, DROP COLUMN contact_name, DROP COLUMN email, DROP COLUMN phone,
      DROP COLUMN end_date, DROP COLUMN days, MODIFY order_id INT NOT NULL
  `);
}
