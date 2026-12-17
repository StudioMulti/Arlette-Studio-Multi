import fs from 'node:fs';
import path from 'node:path';
import bcrypt from 'bcrypt';
import env from '../utils/env.js';
import db, { migrate } from '../config/db.js';
import { setSetting } from '../models/settings.js';
import { createBuggy, setBuggyImages, setBuggyState } from '../models/buggies.js';
import { imageUrl } from '../middleware/upload.js';
import { rentalPrice } from '../constants/rental.js';
import { addMonths } from '../utils/dates.js';
import { toCents } from '../utils/money.js';

if (!env.admin.password) {
  console.error('Set ADMIN_PASSWORD in .env before seeding');
  process.exit(1);
}

await migrate();

// [name, email, address]
const babytheken = [
  ['Babytheek Molenbeek', 'molenbeek@babytheek.example', 'Graaf van Vlaanderenstraat 1, 1080 Molenbeek'],
  ['Babytheek Schaarbeek', 'schaarbeek@babytheek.example', 'Haachtsesteenweg 2, 1030 Schaarbeek'],
];

// [first, last, code, municipality, babytheek index]
const volunteers = [
  ['Jan', 'Allen', '075647', 'Molenbeek', 0],
  ['Sofie', 'Peeters', '381920', 'Schaarbeek', 1],
  ['Mohamed', 'El Amrani', '552013', 'Anderlecht', 0],
];

// [name, type, brand, model, color, seatType, status, zone, kg, months, price, compatible (indexes), image]
// 0-25 each play a werkplaats/dashboard scenario (see `states` and `rentals` below), 26+ are simply available
const buggies = [
  ['Zapp', 'plooibuggy', 'Quinny', 'Zapp', 'grijs', 'met_rijrichting', 'gereserveerd', '1A', 15, 12, 1.0, [], 'quinny-zapp'],
  ['Buzz 3', 'onderstel', 'Quinny', 'Buzz 3', 'zwart', 'omkeerbaar', 'beschikbaar', '2A', 15, 12, 1.4, [], 'quinny-buzz-3'],
  ['Orfeo', 'plooibuggy', 'Cybex', 'Orfeo', 'beige', 'met_rijrichting', 'uitgeleend', '1A', 22, 6, 1.1, [], 'cybex-orfeo'],
  ['Sleek', 'onderstel', 'Thule', 'Sleek', 'grijs', 'omkeerbaar', 'beschikbaar', '2A', 22, 12, 1.8, [], 'thule-sleek'],
  ['Day2', 'onderstel', 'Joolz', 'Day2', 'blauw', 'omkeerbaar', 'uitgeleend', '2A', 22, 12, 1.5, [], 'joolz-day2'],
  ['Cameleon', 'onderstel', 'Bugaboo', 'Cameleon', 'zwart', 'omkeerbaar', 'gereserveerd', '2B', 17, 24, 1.6, [], 'bugaboo-cameleon'],
  ['Quest', 'plooibuggy', 'Maclaren', 'Quest', 'zwart', 'met_rijrichting', 'te_herstellen', '3A', 25, 12, 0.9, [], 'maclaren-quest'],
  ['Maxi-Cosi 1', 'zitje', 'Maxi-Cosi', 'Maxi-Cosi', 'grijs', 'tegen_rijrichting', 'te_inspecteren', '3A', 13, 12, 0.7, [3], 'maxi-cosi'],
  ['Pebble Plus', 'zitje', 'Maxi-Cosi', 'Pebble Plus with Isofix', 'zwart', 'tegen_rijrichting', 'in_reparatie', '3B', 13, 12, 0.8, [4], 'maxi-cosi-pebble-plus'],
  ['Dream', 'draagmand', 'Quinny', 'Dream 1', 'grijs', 'tegen_rijrichting', 'beschikbaar', '3B', 9, 6, 0.7, [1, 5], 'quinny-dream'],
  ['Essential 1', 'plooibuggy', 'Dreambee', 'Essential', 'zwart', 'met_rijrichting', 'intake', '4A', 15, 12, 0.8, [], 'dreambee-essential'],
  ['Runner', 'onderstel', 'Bugaboo', 'Runner', 'zwart', 'met_rijrichting', 'intake', '4A', 22, 12, 1.6, [], 'bugaboo-runner'],
  ['City Sport', 'plooibuggy', 'Graco', 'City Sport', 'blauw', 'met_rijrichting', 'uitgeleend', '1A', 15, 12, 0.8, [], 'graco-city-sport'],
  ['Stella 1', 'onderstel', 'Maxi-Cosi', 'Stella', 'grijs', 'omkeerbaar', 'uitgeleend', '1B', 22, 6, 1.1, [], 'maxi-cosi-stella'],
  ['Mura 4 1', 'onderstel', 'Maxi-Cosi', 'Mura 4', 'zwart', 'omkeerbaar', 'gereserveerd', '2A', 15, 12, 1.3, [], 'maxi-cosi-mura-4'],
  ['Urban Jungle 1', 'onderstel', 'Mountain Buggy', 'Urban Jungle', 'groen', 'omkeerbaar', 'gereserveerd', '2B', 20, 12, 1.5, [], 'mountain-buggy-urban-jungle'],
  ['Maxi-Cosi 2', 'zitje', 'Maxi-Cosi', 'Maxi-Cosi', 'zwart', 'tegen_rijrichting', 'gereserveerd', '2B', 13, 12, 0.7, [15], 'maxi-cosi'],
  ['Streety Plus 1', 'plooibuggy', 'Bébé Confort', 'Streety Plus', 'rood', 'met_rijrichting', 'te_inspecteren', '3A', 15, 12, 0.8, [], 'bebe-confort-streety-plus'],
  ['Zoom', 'plooibuggy', 'ABC Design', 'Zoom', 'grijs', 'met_rijrichting', 'te_herstellen', '3A', 22, 12, 1.0, [], 'abc-design-zoom'],
  ['Modes', 'onderstel', 'Graco', 'Modes', 'grijs', 'omkeerbaar', 'te_herstellen', '3B', 15, 12, 1.0, [], 'graco-modes'],
  ['Maxi-Cosi 3', 'zitje', 'Maxi-Cosi', 'Maxi-Cosi', 'beige', 'tegen_rijrichting', 'in_reparatie', '3B', 13, 12, 0.7, [], 'maxi-cosi'],
  ['Maxi-Cosi 4', 'zitje', 'Maxi-Cosi', 'Maxi-Cosi', 'rood', 'tegen_rijrichting', 'af_te_schrijven', '5A', 13, 12, 0.7, [], 'maxi-cosi'],
  ['Macella', 'plooibuggy', 'Pericles', 'Macella', 'grijs', 'met_rijrichting', 'af_te_schrijven', '5A', 15, 6, 0.7, [], 'pericles-macella'],
  ['Topmark', 'plooibuggy', 'Topmark', 'Topmark', 'blauw', 'met_rijrichting', 'af_te_schrijven', '5A', 15, 12, 0.7, [], 'topmark'],
  ['Evo', 'onderstel', 'Mutsy', 'Evo', 'zwart', 'omkeerbaar', 'afgeschreven', '5B', 15, 12, 0.9, [], 'mutsy-evo'],
  ['Nova', 'onderstel', 'Maxi-Cosi', 'Nova', 'grijs', 'omkeerbaar', 'beschikbaar', '2A', 22, 12, 1.2, [], 'maxi-cosi-nova'],
  ['Buzz 3 Blauw', 'onderstel', 'Quinny', 'Buzz 3', 'blauw', 'omkeerbaar', 'beschikbaar', '2A', 15, 12, 1.4, [], 'quinny-buzz-3'],
  ['Buzz 3 Rood', 'onderstel', 'Quinny', 'Buzz 3', 'rood', 'omkeerbaar', 'beschikbaar', '2A', 15, 12, 1.4, [], 'quinny-buzz-3'],
  ['Balios S Lux 1', 'onderstel', 'Cybex', 'Gold Balios S Lux', 'grijs', 'omkeerbaar', 'beschikbaar', '2B', 22, 12, 1.5, [], 'cybex-balios-s-lux'],
  ['Balios S Lux 2', 'onderstel', 'Cybex', 'Gold Balios S Lux', 'beige', 'omkeerbaar', 'beschikbaar', '2B', 22, 12, 1.5, [], 'cybex-balios-s-lux'],
  ['Essential 2', 'plooibuggy', 'Dreambee', 'Essential', 'grijs', 'met_rijrichting', 'beschikbaar', '1A', 15, 12, 0.8, [], 'dreambee-essential'],
  ['Essential 3', 'plooibuggy', 'Dreambee', 'Essential', 'blauw', 'met_rijrichting', 'beschikbaar', '1A', 15, 12, 0.8, [], 'dreambee-essential'],
  ['Streety Plus 2', 'plooibuggy', 'Bébé Confort', 'Streety Plus', 'grijs', 'met_rijrichting', 'beschikbaar', '1A', 15, 12, 0.8, [], 'bebe-confort-streety-plus'],
  ['Mura 4 2', 'onderstel', 'Maxi-Cosi', 'Mura 4', 'grijs', 'omkeerbaar', 'beschikbaar', '2A', 15, 12, 1.3, [], 'maxi-cosi-mura-4'],
  ['Mura 4 3', 'onderstel', 'Maxi-Cosi', 'Mura 4', 'beige', 'omkeerbaar', 'beschikbaar', '2A', 15, 12, 1.3, [], 'maxi-cosi-mura-4'],
  ['Stella 2', 'onderstel', 'Maxi-Cosi', 'Stella', 'zwart', 'omkeerbaar', 'beschikbaar', '1B', 22, 6, 1.1, [], 'maxi-cosi-stella'],
  ['Maxi-Cosi 5', 'zitje', 'Maxi-Cosi', 'Maxi-Cosi', 'grijs', 'tegen_rijrichting', 'beschikbaar', '3B', 13, 12, 0.7, [33], 'maxi-cosi'],
  ['Maxi-Cosi 6', 'zitje', 'Maxi-Cosi', 'Maxi-Cosi', 'zwart', 'tegen_rijrichting', 'beschikbaar', '3B', 13, 12, 0.7, [34], 'maxi-cosi'],
  ['Maxi-Cosi 7', 'zitje', 'Maxi-Cosi', 'Maxi-Cosi', 'blauw', 'tegen_rijrichting', 'beschikbaar', '3B', 13, 12, 0.7, [], 'maxi-cosi'],
  ['Bee', 'plooibuggy', 'Bugaboo', 'Bee', 'zwart', 'omkeerbaar', 'beschikbaar', '1B', 22, 12, 1.3, [], 'bugaboo-bee'],
  ['Urban Jungle 2', 'onderstel', 'Mountain Buggy', 'Urban Jungle', 'zwart', 'omkeerbaar', 'beschikbaar', '2B', 20, 12, 1.5, [], 'mountain-buggy-urban-jungle'],
  ['Little Dutch', 'plooibuggy', 'Little Dutch', 'Little Dutch', 'beige', 'met_rijrichting', 'beschikbaar', '1B', 22, 12, 1.0, [], 'little-dutch'],
  ['Metro', 'plooibuggy', 'Ergobaby', 'Metro', 'grijs', 'met_rijrichting', 'beschikbaar', '1B', 22, 12, 1.1, [], 'ergobaby-metro'],
  ['Baby Blue Jeans', 'plooibuggy', 'Pericles', 'Baby Blue Jeans black', 'zwart', 'met_rijrichting', 'beschikbaar', '1A', 15, 6, 0.7, [], 'pericles-baby-blue-jeans'],
  ['Trike 1', 'plooibuggy', 'Chicco', 'Trike', 'rood', 'met_rijrichting', 'beschikbaar', '4B', 20, 12, 0.7, [], 'chicco-trike'],
  ['Trike 2', 'plooibuggy', 'Chicco', 'Trike', 'blauw', 'met_rijrichting', 'beschikbaar', '4B', 20, 12, 0.7, [], 'chicco-trike'],
];

// Werkplaats state beyond the status, by buggy index (applied after the generic needs_* defaults)
const states = {
  18: { needsRepair: false, needsCleaning: true }, // te_herstellen: only cleaning
  19: { needsRepair: true, needsCleaning: false, cleaningDone: true }, // te_herstellen: cleaned, repair left
  20: { needsRepair: true, needsCleaning: false, cleaningDone: true }, // in_reparatie: cleaned, repair left
  21: { needsRepair: true, needsCleaning: true, scrapReason: 'Frame gebarsten na inspectie', statusBeforeScrap: 'te_inspecteren' },
  22: { needsRepair: true, scrapReason: 'Herstelling kost meer dan de buggy waard is', statusBeforeScrap: 'in_reparatie' },
  23: { needsRepair: true, needsCleaning: true, scrapReason: 'Schimmel in de stof bij intake', statusBeforeScrap: 'intake' },
  24: { scrapReason: 'Wielas afgebroken', statusBeforeScrap: 'te_herstellen', scrappedAt: new Date(Date.now() - 3 * 86_400_000).toISOString() },
};

// Dates relative to today, so the scenarios (overdue, late pickup, ...) stay true whenever you seed
const today = new Date().toISOString().slice(0, 10);
const day = (n) => { const d = new Date(`${today}T00:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
// Start date of a rental of that many months that ends extraDays before today
const monthsAgo = (months, extraDays = 0) => addMonths(day(-extraDays), -months);

// One rental per werkplaats step; the buggy statuses above match. Rentals with the same order key share one order.
const rentals = [
  // [buggy index, volunteer index, contact, email, phone, start, months, status, order key?]
  // Returns in a few months
  [2, 0, 'Fatima Benali', 'fatima.benali@example.com', '+32470123456', day(-25), 4, 'opgehaald'],
  // Overdue: should have returned weeks ago
  [4, 1, 'Lucas Dubois', 'lucas.dubois@example.com', '+32485987654', monthsAgo(3, 40), 3, 'opgehaald'],
  // Overdue by a day
  [12, 2, 'Ines Wouters', 'ines.wouters@example.com', '+32471223344', monthsAgo(2, 1), 2, 'opgehaald'],
  // Returns today
  [13, 1, 'Youssef Amrani', 'youssef.amrani@example.com', '+32472334455', monthsAgo(1), 1, 'opgehaald'],
  // Still to prep
  [0, 2, 'Amira Haddad', 'amira.haddad@example.com', '+32476554433', day(21), 6, 'gereserveerd'],
  // Start date passed, never prepped
  [14, 0, 'Pieter De Smet', 'pieter.desmet@example.com', '+32473445566', day(-3), 3, 'gereserveerd'],
  // Prepped, waiting for pickup today
  [5, 0, 'Tom Janssens', 'tom.janssens@example.com', '+32498112233', today, 3, 'klaar'],
  // Prepped, pickup date passed (two buggies, one order)
  [15, 1, 'Sara Maes', 'sara.maes@example.com', '+32474556677', day(-5), 6, 'klaar', 'maes'],
  [16, 1, 'Sara Maes', 'sara.maes@example.com', '+32474556677', day(-5), 6, 'klaar', 'maes'],
  // Back, waiting for inspection
  [7, 1, 'Nora Claes', 'nora.claes@example.com', '+32479667788', monthsAgo(3, 5), 3, 'terug'],
  // Just came back today
  [17, 2, 'Elif Yilmaz', 'elif.yilmaz@example.com', '+32475667788', monthsAgo(2), 2, 'terug'],
  // History: finished and cancelled rentals of buggies that are free again
  [1, 0, 'Hanne Willems', 'hanne.willems@example.com', '+32476778899', monthsAgo(8), 4, 'afgerond'],
  [25, 2, 'Bram Peeters', 'bram.peeters@example.com', '+32477889900', monthsAgo(6), 3, 'afgerond'],
  [3, 1, 'Lotte Hermans', 'lotte.hermans@example.com', '+32478990011', day(40), 3, 'geannuleerd'],
  [21, 0, 'Kobe Jacobs', 'kobe.jacobs@example.com', '+32479001122', monthsAgo(4), 3, 'afgerond'],
];

// Product photos per model (buggy-<image>.jpg), portraits from randomuser.me
const SEED_IMAGES = path.join(import.meta.dirname, 'assets', 'seed');

// Own copy per record, deletes remove files
function seedImage(name, copy = '') {
  fs.mkdirSync(env.uploads.dir, { recursive: true });
  const filename = `seed-${name}${copy && `-${copy}`}.jpg`;
  fs.copyFileSync(path.join(SEED_IMAGES, `${name}.jpg`), path.join(env.uploads.dir, filename));
  return imageUrl(filename);
}

const theme = {
  background1: '#F4EFD7',
  background2: '#95CBBD',
  textOnBackground1: '#2F3130',
  textOnBackground2: '#2F3130',
  textOnButton: '#F4EFD7',
  accent1: '#E6496F',
  accent2: '#95CBBD',
};

// "Type buggy" per buggy type
const categories = {
  plooibuggy: ['plooibuggy'],
  onderstel: ['draagmand_onderstel', 'zitje_onderstel'],
  draagmand: ['draagmand_onderstel'],
  zitje: ['zitje_onderstel'],
};

const passwordHash = await bcrypt.hash(env.admin.password, 12);

// TODO before real data: the root package.json `serve` script runs this seed, so every server start wipes the database
await db.transaction(async () => {
  for (const table of ['rentals', 'orders', 'sessions', 'buggies', 'users', 'babytheken', 'settings']) {
    await db.run(`DELETE FROM ${table}`);
  }

  await db.run(`
    INSERT INTO users (role, first_name, last_name, email, password_hash, photo)
    VALUES ('admin', 'Gwen', 'Admin', ?, ?, ?)
  `, env.admin.email, passwordHash, seedImage('admin'));
  // Same password as the admin
  await db.run(`
    INSERT INTO users (role, first_name, last_name, email, password_hash)
    VALUES ('technieker', 'Jens', 'Technieker', 'technieker@example.com', ?)
  `, passwordHash);
  // Development only: quick technieker login tech / tech (the login form accepts it as e-mail in dev)
  if (env.server.environment === 'development') {
    await db.run(`
      INSERT INTO users (role, first_name, last_name, email, password_hash)
      VALUES ('technieker', 'Tech', 'Dev', 'tech', ?)
    `, await bcrypt.hash('tech', 12));
  }

  const babytheekIds = [];
  for (const b of babytheken) {
    babytheekIds.push((await db.run('INSERT INTO babytheken (name, email, address) VALUES (?, ?, ?)', ...b)).id);
  }

  const volunteerIds = [];
  for (const [i, [first, last, code, municipality, babytheek]] of volunteers.entries()) {
    const { id } = await db.run(`
      INSERT INTO users (role, first_name, last_name, code, municipality, babytheek_id) VALUES ('vrijwilliger', ?, ?, ?, ?, ?)
    `, first, last, code, municipality, babytheekIds[babytheek]);
    await db.run('UPDATE users SET photo = ? WHERE id = ?', seedImage(`volunteer-${i + 1}`), id);
    volunteerIds.push(id);
  }

  await db.run('UPDATE brands SET last_number = 0');
  const buggyIds = [];
  for (const [i, [name, type, brand, model, color, seatType, status, zone, maxWeightKg, maxRentalMonths,
    pricePerDay, compatible, image]] of buggies.entries()) {
    const { id } = await createBuggy({
      intakeId: `INT-${String(i + 1).padStart(3, '0')}`,
      name, type, categories: categories[type], brand, model, color, seatType, status, zone, maxWeightKg, maxRentalMonths, pricePerDay,
      description: `${brand} ${model}.`,
      compatibleWith: compatible.map((j) => buggyIds[j]),
    });
    // Not every model has a photo (yet)
    if (fs.existsSync(path.join(SEED_IMAGES, `buggy-${image}.jpg`))) await setBuggyImages(id, [seedImage(`buggy-${image}`, `${i + 1}`)]);
    buggyIds.push(id);
  }

  const orderIds = {};
  for (const [buggy, volunteer, contact, email, phone, start, months, status, orderKey] of rentals) {
    const pricePerDay = buggies[buggy][10];
    const { price } = rentalPrice(pricePerDay, start, months);
    const returnedAt = ['terug', 'afgerond'].includes(status) ? addMonths(start, months) : null;
    let orderId = orderKey && orderIds[orderKey];
    if (orderId) {
      await db.run('UPDATE orders SET total_price = total_price + ? WHERE id = ?', toCents(price), orderId);
    } else {
      ({ id: orderId } = await db.run(`
        INSERT INTO orders (volunteer_id, babytheek_id, contact_name, email, phone, total_price)
        VALUES (?, (SELECT babytheek_id FROM users WHERE id = ?), ?, ?, ?, ?)
      `, volunteerIds[volunteer], volunteerIds[volunteer], contact, email, phone, toCents(price)));
      if (orderKey) orderIds[orderKey] = orderId;
    }
    await db.run(`
      INSERT INTO rentals (order_id, buggy_id, start_date, months, price_per_day, price, status, returned_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `, orderId, buggyIds[buggy], start, months, toCents(pricePerDay), toCents(price), status, returnedAt);
  }
  // Repair and cleaning are not done until the inspection says so
  await db.run("UPDATE buggies SET needs_repair = 1, needs_cleaning = 1 WHERE status IN ('te_inspecteren', 'intake')");
  await db.run("UPDATE buggies SET needs_repair = 1 WHERE status IN ('te_herstellen', 'in_reparatie')");
  for (const [i, state] of Object.entries(states)) await setBuggyState(buggyIds[i], state);

  await setSetting('bufferDays', 28);
  await setSetting('maxBufferDays', 112);
  await setSetting('maxRentalDays', 365);
  await setSetting('minimumPrice', 70); // €0,70/dag: the cheapest seeded buggy
  await setSetting('theme', theme);
  await setSetting('arletteEmail', 'info@arlette.example');
});

await db.close();
console.log('Seed complete');
