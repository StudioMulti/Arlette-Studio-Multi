import db from '../config/db.js';
import { DEFAULT_CATEGORIES } from '../constants/buggy.js';

export async function listCategories() {
  const rows = await db.all(`
    SELECT c.*, (SELECT COUNT(*) FROM buggy_category_links l WHERE l.category_id = c.id) AS buggy_count
    FROM buggy_categories c ORDER BY name COLLATE NOCASE
  `);
  return rows.map((row) => ({
    id: row.id, name: row.name, key: row.filter_key, buggyCount: Number(row.buggy_count),
  }));
}

export const findCategory = async (id) => (await listCategories()).find((c) => c.id === id);

/** The category with this name (case-insensitive), or undefined. */
export function findCategoryByName(name) {
  return db.get('SELECT id FROM buggy_categories WHERE name = ? COLLATE NOCASE', name.trim());
}

// "Duobuggy (3 zitjes)" -> "duobuggy_3_zitjes"
const slug = (name) => name.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
  .replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '') || 'type';

// The key is what filter links use. It never changes, so a rename keeps every link and the
// Bouw je buggy tool working; a default that was deleted gets its own key back.
async function newKey(name) {
  const base = DEFAULT_CATEGORIES.find((c) => c.name.toLowerCase() === name.toLowerCase())?.key ?? slug(name);
  const taken = new Set((await listCategories()).map((c) => c.key));
  let key = base;
  for (let n = 2; taken.has(key); n++) key = `${base}_${n}`;
  return key;
}

export const createCategory = (name) => db.transaction(async () => {
  const { id } = await db.run(
    'INSERT INTO buggy_categories (name, filter_key) VALUES (?, ?)', name, await newKey(name),
  );
  return findCategory(id);
});

export async function renameCategory(id, name) {
  await db.run('UPDATE buggy_categories SET name = ? WHERE id = ?', name, id);
  return findCategory(id);
}

export function deleteCategory(id) {
  return db.run('DELETE FROM buggy_categories WHERE id = ?', id);
}
