import db from '../config/db.js';
import { serializeBuggy } from '../utils/serialize.js';
import { buggyCode } from '../utils/codes.js';
import { toCents } from '../utils/money.js';
import { SCRAPPED_RETENTION_DAYS } from '../constants/buggy.js';
import { removeImageFile } from '../middleware/upload.js';

const SELECT = `
  SELECT b.*, t.name AS type, br.name AS brand FROM buggies b
  JOIN buggy_types t ON t.id = b.type_id JOIN brands br ON br.id = b.brand_id
`;
const MAX_SEARCH_WORDS = 10;
const list = (ids) => ids.map(() => '?').join(', ');

// Adds each buggy's "past met" ids and "type buggy" keys, then serializes
async function withLinks(rows) {
  if (!rows.length) return [];
  const ids = rows.map((r) => r.id);
  const compatible = await db.all(
    `SELECT buggy_id, other_id FROM buggy_compatibility WHERE buggy_id IN (${list(ids)}) ORDER BY other_id`, ...ids,
  );
  const categories = await db.all(`
    SELECT l.buggy_id, c.filter_key FROM buggy_category_links l JOIN buggy_categories c ON c.id = l.category_id
    WHERE l.buggy_id IN (${list(ids)}) ORDER BY c.id
  `, ...ids);
  return rows.map((row) => serializeBuggy({
    ...row,
    categories: categories.filter((l) => l.buggy_id === row.id).map((l) => l.filter_key),
    compatibleWith: compatible.filter((l) => l.buggy_id === row.id).map((l) => l.other_id),
  }));
}

export async function findBuggy(id) {
  const row = await db.get(`${SELECT} WHERE b.id = ?`, id);
  return row && (await withLinks([row]))[0];
}

export async function listBuggies({ q, statuses, zone } = {}) {
  const where = [];
  const params = [];

  // Every word must match some field, so "bugaboo ONBUG001" finds that buggy
  for (const word of (q ?? '').split(/\s+/).filter(Boolean).slice(0, MAX_SEARCH_WORDS)) {
    // "#12" or "12" also matches buggy id 12
    const id = /^#?\d+$/.test(word) ? Number(word.replace('#', '')) : -1;
    where.push('(b.name LIKE ? OR br.name LIKE ? OR b.model LIKE ? OR b.code LIKE ? OR b.intake_id LIKE ? OR b.id = ?)');
    params.push(`%${word}%`, `%${word}%`, `%${word}%`, `%${word}%`, `%${word}%`, id);
  }
  if (statuses?.length) {
    where.push(`b.status IN (${list(statuses)})`);
    params.push(...statuses);
  }
  if (zone) {
    where.push('b.zone = ?');
    params.push(zone);
  }

  const clause = where.length ? `WHERE ${where.join(' AND ')}` : '';
  return withLinks(await db.all(`${SELECT} ${clause} ORDER BY b.created_at DESC, b.id DESC`, ...params));
}

/** Buggies listed in `ids`, in id order. */
export async function findBuggies(ids) {
  if (!ids.length) return [];
  return withLinks(await db.all(`${SELECT} WHERE b.id IN (${list(ids)}) ORDER BY b.id`, ...ids));
}

export async function existingIds(ids) {
  return (await findBuggies(ids)).map((b) => b.id);
}

// Numbers per brand are never reused; caller holds a transaction
async function nextCode(type, brand) {
  const { prefix } = await db.get('SELECT prefix FROM buggy_types WHERE name = ? COLLATE NOCASE', type);
  await db.run('UPDATE brands SET last_number = last_number + 1 WHERE name = ? COLLATE NOCASE', brand);
  const { short, last_number: n } = await db.get(
    'SELECT short, last_number FROM brands WHERE name = ? COLLATE NOCASE', brand,
  );
  return buggyCode(prefix, short, n);
}

const TYPE_ID = '(SELECT id FROM buggy_types WHERE name = @type COLLATE NOCASE)';
const BRAND_ID = '(SELECT id FROM brands WHERE name = @brand COLLATE NOCASE)';

export const createBuggy = (input) => db.transaction(async () => {
  const code = await nextCode(input.type, input.brand);
  const { id } = await db.run(`
    INSERT INTO buggies (code, intake_id, name, type_id, brand_id, model, color, seat_type, status, zone,
      max_weight_kg, max_rental_months, price_per_day, description)
    VALUES (@code, @intakeId, @name, ${TYPE_ID}, ${BRAND_ID}, @model, @color, @seatType, @status, @zone,
      @maxWeightKg, @maxRentalMonths, @pricePerDay, @description)
  `, { ...toRow(input), code });
  await setCompatible(id, input.compatibleWith);
  await setCategories(id, input.categories);
  return findBuggy(id);
});

export const updateBuggy = (id, input) => db.transaction(async () => {
  await db.run(`
    UPDATE buggies SET intake_id = @intakeId, name = @name, type_id = ${TYPE_ID}, brand_id = ${BRAND_ID},
      model = @model, color = @color, seat_type = @seatType, status = @status, zone = @zone,
      max_weight_kg = @maxWeightKg, max_rental_months = @maxRentalMonths,
      price_per_day = @pricePerDay, description = @description
    WHERE id = @id
  `, { ...toRow(input), id });
  await setCompatible(id, input.compatibleWith);
  await setCategories(id, input.categories);
  return findBuggy(id);
});

// "Type buggy": replaces the buggy's categories; not given = unchanged
async function setCategories(id, keys) {
  if (!keys) return;
  await db.run('DELETE FROM buggy_category_links WHERE buggy_id = ?', id);
  for (const key of new Set(keys)) {
    await db.run(
      'INSERT INTO buggy_category_links (buggy_id, category_id) SELECT ?, id FROM buggy_categories WHERE filter_key = ?', id, key,
    );
  }
}

// "Past met" is mutual: stored in both directions
async function setCompatible(id, ids) {
  await db.run('DELETE FROM buggy_compatibility WHERE buggy_id = ? OR other_id = ?', id, id);
  for (const other of new Set(ids)) {
    await db.run('INSERT INTO buggy_compatibility (buggy_id, other_id) VALUES (?, ?), (?, ?)', id, other, other, id);
  }
}

export function setBuggyStatus(id, status) {
  return db.run('UPDATE buggies SET status = ? WHERE id = ?', status, id);
}

const STATE_COLUMNS = {
  status: 'status', needsRepair: 'needs_repair', needsCleaning: 'needs_cleaning',
  repairDone: 'repair_done', cleaningDone: 'cleaning_done', scrappedAt: 'scrapped_at', scrapReason: 'scrap_reason',
  statusBeforeScrap: 'status_before_scrap',
};

/** Updates the werkplaats fields that are given (see STATE_COLUMNS). */
export function setBuggyState(id, state) {
  const keys = Object.keys(STATE_COLUMNS).filter((k) => state[k] !== undefined);
  const value = (k) => (typeof state[k] === 'boolean' ? Number(state[k]) : state[k]);
  return db.run(
    `UPDATE buggies SET ${keys.map((k) => `${STATE_COLUMNS[k]} = ?`).join(', ')} WHERE id = ?`,
    ...keys.map(value), id,
  );
}

/**
 * Raises every buggy priced below the minimum price (cents) to that minimum. Runs when the minimum changes and at
 * startup, so a buggy never stays below it (e.g. after a seed or a manual database edit). Returns how many changed.
 */
export async function raiseToMinimumPrice(minimumCents) {
  const { changes } = await db.run('UPDATE buggies SET price_per_day = ? WHERE price_per_day < ?', minimumCents, minimumCents);
  return changes ?? 0;
}

/** Deletes buggies scrapped more than SCRAPPED_RETENTION_DAYS ago, with their images. Returns how many. */
export async function purgeScrappedBuggies(now = new Date()) {
  const cutoff = new Date(now.getTime() - SCRAPPED_RETENTION_DAYS * 86_400_000).toISOString();
  const rows = await db.all("SELECT id FROM buggies WHERE status = 'afgeschreven' AND scrapped_at < ?", cutoff);
  for (const { id } of rows) {
    const buggy = await findBuggy(id);
    await deleteBuggy(id);
    buggy.images.forEach(removeImageFile);
  }
  return rows.length;
}

export async function setBuggyImages(id, images) {
  await db.run('UPDATE buggies SET images = ? WHERE id = ?', JSON.stringify(images), id);
  return findBuggy(id);
}

// Links to other buggies go by ON DELETE CASCADE
export function deleteBuggy(id) {
  return db.run('DELETE FROM buggies WHERE id = ?', id);
}

function toRow(input) {
  return {
    intakeId: (input.intakeId ?? '').trim(),
    name: input.name.trim(),
    type: input.type,
    brand: input.brand.trim(),
    model: (input.model ?? '').trim(),
    color: input.color ?? null,
    seatType: input.seatType ?? null,
    status: input.status,
    zone: input.zone.trim(),
    maxWeightKg: input.maxWeightKg,
    maxRentalMonths: input.maxRentalMonths,
    pricePerDay: toCents(input.pricePerDay),
    description: (input.description ?? '').trim(),
  };
}
