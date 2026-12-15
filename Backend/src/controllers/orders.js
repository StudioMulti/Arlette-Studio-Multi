import db from '../config/db.js';
import ApiError from '../utils/ApiError.js';
import { validate, isIsoDate } from '../utils/validate.js';
import { findBuggy, setBuggyStatus } from '../models/buggies.js';
import * as Orders from '../models/orders.js';
import { addMonths, startDateError } from '../utils/dates.js';
import { allowedMonths, rentalPrice, sumPrices } from '../constants/rental.js';
import { readSettings } from '../models/settings.js';
import { visibleFor, isLendable } from './buggies.js';
import { contactRules } from './rentals.js';
import { toCents } from '../utils/money.js';
import { serializeOrder } from '../utils/serialize.js';
import { orderPlaced } from '../services/notify.js';

// Checks every cart item; errors are keyed "items.<i>.<field>" so the UI can mark the row
async function checkItems(items, user) {
  if (!Array.isArray(items) || items.length === 0) {
    throw ApiError.validation({ items: 'Uw winkelwagen is leeg' });
  }

  const fields = {};
  const seen = new Set();
  const { maxRentalDays } = await readSettings();
  const checked = [];
  for (const [i, item] of items.entries()) {
    const key = (field) => `items.${i}.${field}`;
    const buggy = Number.isInteger(item?.buggyId) ? await findBuggy(item.buggyId) : null;

    if (!buggy || !visibleFor(user, buggy)) {
      fields[key('buggyId')] = 'Buggy niet gevonden';
    } else if (!isLendable(buggy)) {
      fields[key('buggyId')] = 'Deze buggy is niet beschikbaar';
    } else if (seen.has(buggy.id)) {
      fields[key('buggyId')] = 'Deze buggy staat al in uw winkelwagen';
    }
    if (buggy) seen.add(buggy.id);

    const dateError = await startDateError(item?.startDate, isIsoDate);
    if (dateError) fields[key('startDate')] = dateError;

    if (!dateError && buggy) {
      const months = allowedMonths(item.startDate, buggy.maxRentalMonths, maxRentalDays);
      if (!months.includes(item?.months)) {
        fields[key('months')] = !months.length ? 'Deze buggy kan niet zo lang uitgeleend worden'
          : months.length === 1 ? `Kies een periode van ${months[0]} ${months[0] === 1 ? 'maand' : 'maanden'}`
          : `Kies een periode van ${months[0]} tot ${months.at(-1)} maanden`;
      }
    }

    checked.push({ buggy, startDate: item?.startDate, months: item?.months });
  }

  if (Object.keys(fields).length) throw ApiError.validation(fields);
  return checked;
}

export async function create(req, res) {
  await validate(req.body, contactRules);
  const items = await checkItems(req.body.items, req.user);

  const contact = {
    contactName: req.body.contactName.trim(),
    email: req.body.email.trim(),
    phone: req.body.phone.trim(),
  };

  // Prices are calculated here from the buggy's stored pricePerDay, never taken from the client
  const priced = items.map(({ buggy, startDate, months }) => ({
    buggyId: buggy.id,
    startDate,
    endDate: addMonths(startDate, months),
    months,
    pricePerDay: buggy.pricePerDay,
    ...rentalPrice(buggy.pricePerDay, startDate, months),
  }));
  const totalPrice = sumPrices(priced.map((item) => item.price));

  const INSERT_ORDER = `
    INSERT INTO orders (volunteer_id, babytheek_id, contact_name, email, phone, total_price)
    VALUES (@volunteerId, (SELECT babytheek_id FROM users WHERE id = @volunteerId), @contactName, @email, @phone, @totalPrice)
  `;
  const INSERT_RENTAL = `
    INSERT INTO rentals (order_id, buggy_id, start_date, months, price_per_day, price)
    VALUES (@orderId, @buggyId, @startDate, @months, @pricePerDay, @price)
  `;

  // All rentals or none. Each buggy is reserved, so the catalogue hides it until it is back and checked.
  const order = await db.transaction(async () => {
    const volunteerId = req.user.id;
    const { id: orderId } = await db.run(INSERT_ORDER, { ...contact, volunteerId, totalPrice: toCents(totalPrice) });
    const rentals = [];
    for (const item of priced) {
      const { id } = await db.run(INSERT_RENTAL, {
        ...item, orderId, pricePerDay: toCents(item.pricePerDay), price: toCents(item.price),
      });
      await setBuggyStatus(item.buggyId, 'gereserveerd');
      rentals.push({ rentalId: id, ...item });
    }
    return { id: orderId, ...contact, totalPrice, items: rentals };
  });

  // After the commit: a mail problem must not undo the order
  await orderPlaced(order.id).catch((err) => console.error('order mails failed:', err));
  res.status(201).json(order);
}

// GDPR requests of a family (art. 15-17): view, export, correct and erase the contact details of an order

async function orderOr404(req) {
  const id = Number(req.params.id);
  const order = Number.isInteger(id) ? await Orders.findOrder(id) : undefined;
  if (!order) throw ApiError.notFound('Bestelling niet gevonden');
  return order;
}

export async function show(req, res) {
  const order = await orderOr404(req);
  res.set('Cache-Control', 'no-store').json(serializeOrder(order));
}

/** Same data as show, as a file. */
export async function exportData(req, res) {
  const order = await orderOr404(req);
  res.set('Cache-Control', 'no-store')
    .attachment(`gegevens-bestelling-${order.id}.json`)
    .json(serializeOrder(order));
}

const ANONYMISED = 'De persoonsgegevens van deze bestelling zijn gewist en kunnen niet meer aangepast worden';

/** Corrects one or more contact fields; same rules as a new order. */
export async function update(req, res) {
  const { id, anonymised_at: anonymisedAt } = await orderOr404(req);
  if (anonymisedAt) throw new ApiError('CONFLICT', ANONYMISED);

  const keys = Object.keys(contactRules).filter((key) => req.body?.[key] !== undefined);
  if (!keys.length) throw ApiError.validation({}, 'Geen gegevens om aan te passen');
  await validate(req.body, Object.fromEntries(keys.map((key) => [key, contactRules[key]])));
  await Orders.updateContact(id, Object.fromEntries(keys.map((key) => [key, req.body[key].trim()])));

  const order = await orderOr404(req);
  // Erased by someone else in the meantime: nothing was changed
  if (order.anonymised_at) throw new ApiError('CONFLICT', ANONYMISED);
  res.json(serializeOrder(order));
}

/** Erases the contact details for good. Repeating it is harmless. */
export async function erase(req, res) {
  const id = Number(req.params.id);
  const result = Number.isInteger(id) ? await Orders.anonymiseOrder(id) : 'missing';
  if (result === 'missing') throw ApiError.notFound('Bestelling niet gevonden');
  if (result === 'running') {
    throw new ApiError('CONFLICT', 'De persoonsgegevens kunnen pas gewist worden als elke verhuur van deze bestelling afgerond of geannuleerd is');
  }
  res.status(204).end();
}
