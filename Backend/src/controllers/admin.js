import db from '../config/db.js';
import ApiError from '../utils/ApiError.js';
import { validate, isHexColor, isEmail } from '../utils/validate.js';
import { getSetting, readSettings, setSetting } from '../models/settings.js';
import { MAX_PROMISE_ICON_BYTES, MAX_PROMISE_LENGTH, MAX_PROMISES, PROMISE_DEFAULTS } from '../constants/settings.js';
import { BUGGY_STATUSES } from '../constants/buggy.js';
import { ROLES } from '../constants/roles.js';
import { toCents, toEuros } from '../utils/money.js';
import { raiseToMinimumPrice } from '../models/buggies.js';
import { listRentals } from '../models/rentals.js';
import { rentalEnd, rentalLength } from '../constants/rental.js';

// Rentals not back yet: their period can still be too long for a new term
const RUNNING_RENTAL_STATUSES = ['gereserveerd', 'klaar', 'opgehaald'];

const THEME_KEYS = [
  'background1',
  'background2',
  'textOnBackground1',
  'textOnBackground2',
  'textOnButton',
  'accent1',
  'accent2',
];

// Buggy counts per status for all staff; account counts only for admins
export async function dashboard(req, res) {
  const buggies = Object.fromEntries(BUGGY_STATUSES.map((s) => [s, 0]));
  for (const { status, count } of await db.all('SELECT status, COUNT(*) AS count FROM buggies GROUP BY status')) {
    buggies[status] = Number(count);
  }

  if (req.user.role !== 'admin') return res.json({ buggies });

  const accounts = Object.fromEntries(ROLES.map((r) => [r, 0]));
  for (const { role, count } of await db.all('SELECT role, COUNT(*) AS count FROM users GROUP BY role')) {
    accounts[role] = Number(count);
  }
  res.json({ buggies, accounts });
}

export async function getSettings(req, res) {
  const settings = await readSettings();
  // Prices are not for techniekers, the mail address only for the admin page
  if (req.user.role === 'technieker') {
    delete settings.minimumPrice;
    delete settings.minimumPriceCheckedAt;
  }
  if (req.user.role !== 'admin') delete settings.arletteEmail;
  res.json(settings);
}

export async function updateSettings(req, res) {
  await validate(req.body, {
    bufferDays: (v) => !(Number.isInteger(v) && v >= 0) && 'Buffer moet een geheel getal ≥ 0 zijn',
    maxBufferDays: (v, b) => !(Number.isInteger(v) && v >= b?.bufferDays) && 'Maximum buffer moet ≥ minimum buffer zijn',
    maxRentalDays: (v) => !(Number.isInteger(v) && v >= 0) && 'Termijn moet een geheel getal ≥ 0 zijn',
    minimumPrice: (v) => !(typeof v === 'number' && Number.isFinite(v) && v >= 0) && 'Prijs moet een getal ≥ 0 zijn',
    arletteEmail: (v) => v !== undefined && !(v === '' || isEmail(v?.trim?.())) && 'Ongeldig e-mailadres',
  });
  await setSetting('bufferDays', req.body.bufferDays);
  await setSetting('maxBufferDays', req.body.maxBufferDays);
  await setSetting('maxRentalDays', req.body.maxRentalDays);
  if (req.body.arletteEmail !== undefined) await setSetting('arletteEmail', req.body.arletteEmail.trim());
  const cents = toCents(req.body.minimumPrice);
  // A new minimum counts as checked
  if (cents !== toCents((await readSettings()).minimumPrice)) await setSetting('minimumPriceCheckedAt', today());
  await setSetting('minimumPrice', cents);
  await raiseToMinimumPrice(cents);
  res.json(await readSettings());
}

const today = () => new Date().toISOString().slice(0, 10);

/** The admin confirms the minimum price is still right (yearly dashboard check). */
export async function confirmMinimumPrice(req, res) {
  await setSetting('minimumPriceCheckedAt', today());
  res.json(await readSettings());
}

// Buggies priced below a candidate minimum price
export async function belowMinimumPrice(req, res) {
  const price = Number(req.query.price);
  await validate({ price }, {
    price: (v) => !(Number.isFinite(v) && v >= 0) && 'Prijs moet een getal ≥ 0 zijn',
  });
  const rows = await db.all(
    'SELECT id, code, name, price_per_day FROM buggies WHERE price_per_day < ? ORDER BY name',
    toCents(price),
  );
  res.json(rows.map((r) => ({ id: r.id, code: r.code, name: r.name, pricePerDay: toEuros(r.price_per_day) })));
}

/**
 * Running rentals longer than a candidate "Max huurtermijn" (days). A shorter term only limits new orders:
 * these keep their period; the admin is told before saving.
 */
export async function rentalsOverTerm(req, res) {
  const days = Number(req.query.days);
  await validate({ days }, {
    days: (v) => !(Number.isInteger(v) && v >= 0) && 'Termijn moet een geheel getal ≥ 0 zijn',
  });
  const rows = await listRentals(RUNNING_RENTAL_STATUSES);
  res.json(rows
    .filter((r) => rentalEnd(r) && rentalLength(r.start_date, rentalEnd(r)) > days)
    .map((r) => ({
      id: r.id, contactName: r.contact_name, startDate: r.start_date, endDate: rentalEnd(r),
      buggy: { id: r.buggy_id, code: r.buggy_code, name: r.buggy_name },
    })));
}

export async function getTheme(req, res) {
  res.json((await getSetting('theme')) ?? {});
}

export async function updateTheme(req, res) {
  await validate(req.body, Object.fromEntries(
    THEME_KEYS.map((key) => [key, (v) => !isHexColor(v) && 'Kleur moet #RRGGBB zijn'])
  ));
  const theme = Object.fromEntries(THEME_KEYS.map((key) => [key, req.body[key].toUpperCase()]));
  res.json(await setSetting('theme', theme));
}

/**
 * "Waarom kiezen voor de Buggytheek" on the product page: the stored texts (or the design defaults) and the URL of
 * the admin's own icon, versioned so a new upload is not served from cache; null = the built-in checkmark.
 */
export async function getPromises(req, res) {
  res.json(await promisesBody());
}

async function promisesBody() {
  const icon = await getSetting('promiseIcon');
  return {
    texts: (await getSetting('promises')) ?? PROMISE_DEFAULTS,
    icon: icon ? `/api/promises/icon?v=${encodeURIComponent(icon.updatedAt)}` : null,
  };
}

/** Admin replaces the whole list: 1 to MAX_PROMISES non-empty texts, in display order. */
export async function updatePromises(req, res) {
  const list = req.body;
  if (!Array.isArray(list) || list.length < 1 || list.length > MAX_PROMISES) {
    throw ApiError.validation({ promises: `Geef 1 tot ${MAX_PROMISES} beloftes op` });
  }
  const fields = {};
  list.forEach((text, i) => {
    if (typeof text !== 'string' || !text.trim()) fields[`promises.${i}`] = 'Vul een tekst in';
    else if (text.trim().length > MAX_PROMISE_LENGTH) fields[`promises.${i}`] = `Maximaal ${MAX_PROMISE_LENGTH} tekens`;
  });
  if (Object.keys(fields).length) throw ApiError.validation(fields);
  await setSetting('promises', list.map((text) => text.trim()));
  res.json(await promisesBody());
}

// An SVG document: optional XML declaration, comments and doctype, then the <svg> root up to its end tag
const SVG_DOCUMENT = /^(<\?xml[^>]*\?>\s*)?(<!--[\s\S]*?-->\s*)*(<!DOCTYPE svg[^>[]*>\s*)?<svg[\s>][\s\S]*<\/svg>$/i;

/**
 * The admin's own promise icon. Served as an image with a CSP that blocks scripts, styles from elsewhere and any
 * loading: the frontend shows it in an <img> (no scripts there anyway), this also covers opening the URL directly.
 */
export async function getPromiseIcon(req, res) {
  const icon = await getSetting('promiseIcon');
  if (!icon) throw ApiError.notFound('Geen eigen icoon');
  res.set({
    'Content-Type': 'image/svg+xml; charset=utf-8',
    'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'; img-src data:; sandbox",
    'X-Content-Type-Options': 'nosniff',
    'Cache-Control': 'private, max-age=31536000, immutable', // the URL carries the version
  });
  res.send(icon.svg);
}

/** Admin uploads an SVG ({ svg: "<svg …>…</svg>" }) to replace the checkmark. */
export async function updatePromiseIcon(req, res) {
  const svg = typeof req.body?.svg === 'string' ? req.body.svg.trim() : '';
  let message = null;
  if (!svg) message = 'Kies een SVG-bestand';
  else if (Buffer.byteLength(svg) > MAX_PROMISE_ICON_BYTES) message = `Het icoon mag maximaal ${MAX_PROMISE_ICON_BYTES / 1024} kB zijn`;
  else if (!SVG_DOCUMENT.test(svg) || /<!ENTITY/i.test(svg)) message = 'Dit is geen geldig SVG-bestand';
  if (message) throw ApiError.validation({ svg: message });
  await setSetting('promiseIcon', { svg, updatedAt: new Date().toISOString() });
  res.json(await promisesBody());
}

/** Back to the built-in checkmark. */
export async function resetPromiseIcon(req, res) {
  await db.run('DELETE FROM settings WHERE `key` = ?', 'promiseIcon');
  res.json(await promisesBody());
}
