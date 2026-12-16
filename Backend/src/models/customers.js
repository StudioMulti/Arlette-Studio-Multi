import db from '../config/db.js';

/**
 * Families, derived from the contact details on their orders (there is no customer table), latest order first.
 * Orders with the same email address are one family; its details are those of its latest order.
 * Erased orders are left out: their email is empty, so they would all look like one family.
 */
export async function listCustomers() {
  const orders = await db.all(`
    SELECT id, contact_name, email, phone, created_at FROM orders
    WHERE anonymised_at IS NULL ORDER BY created_at DESC, id DESC`);
  const families = new Map();
  for (const order of orders) {
    const email = order.email.trim().toLowerCase();
    // No email to recognise the family by: the order stands alone
    const key = email || `#${order.id}`;
    const family = families.get(key);
    if (family) family.push(order);
    else families.set(key, [order]);
  }
  return [...families.values()].map(toCustomer);
}

function toCustomer(orders) {
  const [latest] = orders;
  const names = new Map(orders.map((o) => [o.contact_name.trim().toLowerCase(), o.contact_name.trim()]));
  names.delete(latest.contact_name.trim().toLowerCase());
  return {
    id: latest.id,
    contactName: latest.contact_name,
    email: latest.email,
    phone: latest.phone,
    otherNames: [...names.values()],
    orderIds: orders.map((o) => o.id),
    lastOrderAt: latest.created_at,
  };
}

/** The family that placed this order; undefined for an unknown or erased order. */
export async function findCustomer(orderId) {
  return (await listCustomers()).find((c) => c.orderIds.includes(orderId));
}
