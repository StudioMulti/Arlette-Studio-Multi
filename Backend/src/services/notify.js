// The mails of the rental flow. Texts: constants/mailTemplates.js (defaults) and what an admin saved.
//   order made     → klant (with an overview of the reservation), babytheek + Arlette
//   klaar          → klant, babytheek
//   opgehaald      → klant, babytheek + Arlette
//   terug          → klant, babytheek + Arlette
//   released       → babytheek (inspection OK: the buggy is beschikbaar again; not when scrapped)
//   geannuleerd    → klant, babytheek + Arlette
// An order whose personal data was erased (orders.anonymised_at) sends no mail at all, to nobody.
import db from '../config/db.js';
import { getSetting } from '../models/settings.js';
import { getTemplate, render } from '../models/mailTemplates.js';
import { MAIL_TEMPLATES } from '../constants/mailTemplates.js';
import { sendMail } from '../utils/mail.js';
import { toHtml, toText } from '../utils/mailFormat.js';
import { formatEuros, toEuros } from '../utils/money.js';
import { rentalEnd } from '../constants/rental.js';

const formatDate = (iso) => iso && new Date(`${iso.slice(0, 10)}T00:00:00Z`).toLocaleDateString('nl-BE', { timeZone: 'UTC' });
const euros = (cents) => (cents == null ? '-' : formatEuros(toEuros(cents)));
const months = (n) => (n ? `${n} ${n === 1 ? 'maand' : 'maanden'}` : '');

async function recipients(babytheekId) {
  const babytheek = babytheekId ? await db.get('SELECT * FROM babytheken WHERE id = ?', babytheekId) : null;
  return { babytheek, arlette: (await getSetting('arletteEmail')) || '' };
}

const withEnd = (row) => row && { ...row, end_date: rentalEnd(row) };

/** Rental with its buggy, and the contact and babytheek of its order. */
export async function loadRental(id) {
  return withEnd(await db.get(`
    SELECT r.*, b.name AS buggy_name, b.code AS buggy_code,
      o.contact_name, o.email, o.phone, o.babytheek_id, o.anonymised_at
    FROM rentals r
    JOIN buggies b ON b.id = r.buggy_id
    JOIN orders o ON o.id = r.order_id
    WHERE r.id = ?`, id));
}

/** Sends every template of `prefix` (e.g. 'klaar' → klaar_klant, klaar_babytheek) to its people. */
async function sendGroup(prefix, values, { klant, babytheek, arlette }) {
  const address = { klant, babytheek: babytheek?.email, arlette };
  for (const { key } of MAIL_TEMPLATES.filter((t) => t.key.startsWith(`${prefix}_`))) {
    const { to, subject, body } = await getTemplate(key);
    // No recipients chosen: sendMail skips it
    await sendMail({
      to: to.map((who) => address[who]),
      subject: render(subject, values),
      text: toText(body, values),
      html: toHtml(body, values),
    });
  }
}

const shared = (contact, babytheek) => ({
  reservering: String(contact.order_id ?? contact.id),
  klant: contact.contact_name,
  email: contact.email,
  telefoon: contact.phone,
  babytheek: babytheek?.name ?? 'de babytheek',
  babytheekAdres: babytheek?.address ?? '',
});

/** The overview in the order mails: one block per buggy, then the total. Not an invoice. */
function receipt(order, rentals, babytheek, volunteer) {
  const lines = [
    `Reservatie #${order.id} van ${formatDate(order.created_at)}`,
    babytheek && `Babytheek: ${[babytheek.name, babytheek.address].filter(Boolean).join(', ')}`,
    volunteer && `Vrijwilliger: ${volunteer}`,
    `Klant: ${order.contact_name}, ${order.email}, ${order.phone}`,
    '',
    ...rentals.flatMap((r) => [
      `${r.buggy_name} (${r.buggy_code})`,
      `  ${[months(r.months), `${formatDate(r.start_date)}${r.end_date ? ` tot ${formatDate(r.end_date)}` : ''}`].filter(Boolean).join(': ')}`,
      `  ${r.price_per_day != null ? `${euros(r.price_per_day)} per dag, ` : ''}samen ${euros(r.price)}`,
    ]),
    '',
    `Totaal: ${euros(order.total_price)}`,
  ];
  return lines.filter((line) => line !== null && line !== undefined && line !== false).join('\n');
}

export async function orderPlaced(orderId) {
  const order = await db.get(`
    SELECT o.*, u.first_name, u.last_name FROM orders o
    LEFT JOIN users u ON u.id = o.volunteer_id WHERE o.id = ?`, orderId);
  if (order.anonymised_at) return;
  const rentals = (await db.all(`
    SELECT r.*, b.name AS buggy_name, b.code AS buggy_code FROM rentals r
    JOIN buggies b ON b.id = r.buggy_id WHERE r.order_id = ? ORDER BY r.id`, orderId)).map(withEnd);
  const { babytheek, arlette } = await recipients(order.babytheek_id);
  const volunteer = [order.first_name, order.last_name].filter(Boolean).join(' ');

  await sendGroup('order', {
    ...shared(order, babytheek),
    vrijwilliger: volunteer || 'een vrijwilliger',
    totaal: euros(order.total_price),
    bon: receipt(order, rentals, babytheek, volunteer),
  }, { klant: order.email, babytheek, arlette });
}

const STEPS = ['klaar', 'opgehaald', 'terug', 'released', 'geannuleerd'];

/** Mails for a rental that just reached `step` (a rental status or 'released'); other steps send nothing. */
export async function rentalStep(rentalId, step) {
  if (!STEPS.includes(step)) return;
  try {
    const rental = await loadRental(rentalId);
    if (rental.anonymised_at) return;
    const { babytheek, arlette } = await recipients(rental.babytheek_id);
    await sendGroup(step, {
      ...shared(rental, babytheek),
      buggy: rental.buggy_name,
      code: rental.buggy_code,
      startdatum: formatDate(rental.start_date),
      einddatum: formatDate(rental.end_date) ?? '',
    }, { klant: rental.email, babytheek, arlette });
  } catch (err) {
    console.error(`${step} mails for rental ${rentalId} failed:`, err);
  }
}
