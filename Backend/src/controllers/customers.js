import ApiError from '../utils/ApiError.js';
import { findCustomer, listCustomers } from '../models/customers.js';
import { findOrder } from '../models/orders.js';
import { serializeOrder } from '../utils/serialize.js';

export async function list(req, res) {
  res.set('Cache-Control', 'no-store').json(await listCustomers());
}

/** One family with everything we hold about its orders (GDPR art. 15). */
export async function show(req, res) {
  const customer = await findCustomer(Number(req.params.id));
  if (!customer) throw ApiError.notFound('Gezin niet gevonden');
  const orders = await Promise.all(customer.orderIds.map(findOrder));
  res.set('Cache-Control', 'no-store').json({
    ...customer,
    orders: orders.filter(Boolean).map(serializeOrder),
  });
}
