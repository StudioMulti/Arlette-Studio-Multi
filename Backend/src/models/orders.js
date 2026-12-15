import db from '../config/db.js';

// What replaces a family's contact details once erased. Not NULL: the columns don't allow it,
// and an empty email can never receive a mail.
export const ANONYMISED_CONTACT = { contactName: 'Geanonimiseerd', email: '', phone: '' };

// The family still has the buggy, or will get it: we need to be able to reach them
const RUNNING = "('gereserveerd', 'klaar', 'opgehaald', 'terug')";

/** Order with the name of its babytheek and volunteer, plus its rentals (`rentals`, joined with their buggy). */
export async function findOrder(id) {
  const order = await db.get(`
    SELECT orders.*, babytheken.name AS babytheek_name, users.first_name, users.last_name
    FROM orders
    LEFT JOIN babytheken ON babytheken.id = orders.babytheek_id
    LEFT JOIN users ON users.id = orders.volunteer_id
    WHERE orders.id = ?`, id);
  if (!order) return undefined;
  const rentals = await db.all(`
    SELECT rentals.*, buggies.code AS buggy_code, buggies.name AS buggy_name
    FROM rentals JOIN buggies ON buggies.id = rentals.buggy_id
    WHERE rentals.order_id = ? ORDER BY rentals.id`, id);
  return { ...order, rentals };
}

const COLUMNS = { contactName: 'contact_name', email: 'email', phone: 'phone' };

/** Changes the given contact fields, never on an anonymised order. */
export function updateContact(id, contact) {
  const keys = Object.keys(COLUMNS).filter((key) => key in contact);
  return db.run(
    `UPDATE orders SET ${keys.map((key) => `${COLUMNS[key]} = ?`).join(', ')} WHERE id = ? AND anonymised_at IS NULL`,
    ...keys.map((key) => contact[key]), id,
  );
}

/**
 * Erases the contact details; rentals, prices and buggy history stay. Check and update are one statement,
 * so a rental can't be running at the moment its contact disappears.
 * Resolves to 'done' (also when it already was), 'running' or 'missing'.
 */
export function anonymiseOrder(id) {
  return db.transaction(async () => {
    await db.run(`
      UPDATE orders SET contact_name = @contactName, email = @email, phone = @phone, anonymised_at = @now
      WHERE id = @id AND anonymised_at IS NULL
        AND NOT EXISTS (SELECT 1 FROM rentals WHERE rentals.order_id = orders.id AND rentals.status IN ${RUNNING})
    `, { ...ANONYMISED_CONTACT, now: new Date().toISOString(), id });
    const order = await db.get('SELECT anonymised_at FROM orders WHERE id = ?', id);
    if (!order) return 'missing';
    return order.anonymised_at ? 'done' : 'running';
  });
}
