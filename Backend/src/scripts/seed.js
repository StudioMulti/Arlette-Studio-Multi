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

// [name, type, brand, model, color, seatType, status, zone, kg, months, price, labels, isNew, compatible (indexes)]
const buggies = [
  ['Mood', 'plooibuggy', 'Mutsy', 'Mood 2023', 'grijs', 'met_rijrichting', 'gereserveerd', '1A', 15, 12, 1.2, ['Opvouwbaar', 'Past in de auto', 'Extra opbergruimte'], 1, []],
  ['Oxford Cabin Lightweight Travel Stroller', 'plooibuggy', 'Maxi-Cosi', 'Oxford Cabin', 'beige', 'met_rijrichting', 'beschikbaar', '1B', 22, 12, 1.0, ['Opvouwbaar', 'Past in de auto', 'Trap- en stoeprandvriendelijk'], 0, []],
  ['Lara 2', 'plooibuggy', 'Maxi-Cosi', 'Lara2', 'blauw', 'met_rijrichting', 'uitgeleend', '1A', 22, 6, 0.9, ['Opvouwbaar', 'Past in de auto'], 0, []],
  ['Geo3', 'onderstel', 'Joolz', 'Geo3 Mono', 'groen', 'omkeerbaar', 'beschikbaar', '2A', 15, 12, 1.5, ['Uitneembare veiligheidsbeugel', 'Afneembare, wasbare bekleding'], 1, []],
  ['Aer2', 'onderstel', 'Joolz', 'Aer+', 'bruin', 'omkeerbaar', 'uitgeleend', '2A', 22, 12, 1.4, ['Geschikt voor zandstrand', 'Trap- en stoeprandvriendelijk', 'Extra opbergruimte'], 0, []],
  ['Fox 5', 'onderstel', 'Bugaboo', 'Fox 5', 'multi', 'omkeerbaar', 'gereserveerd', '2B', 22, 24, 2.0, ['Geschikt voor zandstrand', 'Trap- en stoeprandvriendelijk', 'Extra opbergruimte', 'Afneembare, wasbare bekleding'], 0, []],
  ['Butterfly', 'plooibuggy', 'Bugaboo', 'Butterfly 2', 'oranje', 'met_rijrichting', 'te_herstellen', '3A', 22, 12, 1.1, ['Opvouwbaar', 'Past in de auto', 'Uitneembare veiligheidsbeugel'], 0, []],
  ['Balios S Lux', 'zitje', 'Cybex', 'Balios S Lux', 'grijs', 'omkeerbaar', 'te_inspecteren', '3A', 22, 12, 0.8, ['Trap- en stoeprandvriendelijk', 'Afneembare, wasbare bekleding', 'Extra opbergruimte'], 1, [3]],
  ['Eezy S Twist+ 2', 'zitje', 'Cybex', 'Eezy S Twist+ 2', 'blauw', 'omkeerbaar', 'in_reparatie', '3B', 22, 6, 0.8, ['Opvouwbaar', 'Uitneembare veiligheidsbeugel'], 0, [4]],
  ['Sleek Bassinet', 'draagmand', 'Thule', 'Sleek Bassinet', 'beige', 'tegen_rijrichting', 'beschikbaar', '3B', 9, 6, 0.7, ['Opvouwbaar', 'Past in de auto', 'Afneembare, wasbare bekleding'], 0, [3, 5]],
  // New, waiting for its intake in the werkplaats
  ['Kite', 'plooibuggy', 'Joolz', 'Aer+ Kite', 'grijs', 'met_rijrichting', 'intake', '4A', 22, 12, 1.2, ['Opvouwbaar', 'Past in de auto'], 1, []],
  // 11+: one per remaining werkplaats/dashboard scenario (see `states` and `rentals` below)
  ['Dragonfly', 'onderstel', 'Bugaboo', 'Dragonfly', 'zwart', 'omkeerbaar', 'intake', '4A', 22, 12, 1.3, ['Trap- en stoeprandvriendelijk'], 0, []],
  ['Mood Groen', 'plooibuggy', 'Mutsy', 'Mood 2022', 'groen', 'met_rijrichting', 'uitgeleend', '1A', 15, 12, 1.0, ['Opvouwbaar'], 0, []],
  ['Lara Rood', 'plooibuggy', 'Maxi-Cosi', 'Lara2', 'rood', 'met_rijrichting', 'uitgeleend', '1B', 22, 6, 0.9, ['Opvouwbaar', 'Past in de auto'], 0, []],
  ['Geo3 Zwart', 'onderstel', 'Joolz', 'Geo3 Mono', 'zwart', 'omkeerbaar', 'gereserveerd', '2A', 15, 12, 1.5, ['Extra opbergruimte'], 0, []],
  ['Fox 3', 'onderstel', 'Bugaboo', 'Fox 3', 'grijs', 'omkeerbaar', 'gereserveerd', '2B', 22, 12, 1.8, ['Geschikt voor zandstrand'], 0, []],
  ['Fox 3 Zitje', 'zitje', 'Bugaboo', 'Fox 3 Seat', 'grijs', 'omkeerbaar', 'gereserveerd', '2B', 22, 12, 0.8, ['Afneembare, wasbare bekleding'], 0, [15]],
  ['Butterfly Blauw', 'plooibuggy', 'Bugaboo', 'Butterfly', 'blauw', 'met_rijrichting', 'te_inspecteren', '3A', 22, 12, 1.1, ['Opvouwbaar'], 0, []],
  ['Oxford Groen', 'plooibuggy', 'Maxi-Cosi', 'Oxford Cabin', 'groen', 'met_rijrichting', 'te_herstellen', '3A', 22, 12, 1.0, ['Opvouwbaar', 'Past in de auto'], 0, []],
  ['Aer Grijs', 'onderstel', 'Joolz', 'Aer+', 'grijs', 'omkeerbaar', 'te_herstellen', '3B', 22, 12, 1.4, ['Trap- en stoeprandvriendelijk'], 0, []],
  ['Eezy Zwart', 'zitje', 'Cybex', 'Eezy S Twist+ 2', 'zwart', 'omkeerbaar', 'in_reparatie', '3B', 22, 6, 0.8, ['Uitneembare veiligheidsbeugel'], 0, []],
  ['Balios Rood', 'zitje', 'Cybex', 'Balios S Lux', 'rood', 'omkeerbaar', 'af_te_schrijven', '5A', 22, 12, 0.8, ['Afneembare, wasbare bekleding'], 0, []],
  ['Sleek Grijs', 'draagmand', 'Thule', 'Sleek Bassinet', 'grijs', 'tegen_rijrichting', 'af_te_schrijven', '5A', 9, 6, 0.7, ['Extra opbergruimte'], 0, []],
  ['Kite Oud', 'plooibuggy', 'Joolz', 'Aer+ Kite', 'beige', 'met_rijrichting', 'af_te_schrijven', '5A', 22, 12, 1.0, ['Opvouwbaar'], 0, []],
  ['Mood Oud', 'plooibuggy', 'Mutsy', 'Mood 2019', 'zwart', 'met_rijrichting', 'afgeschreven', '5B', 15, 12, 0.7, [], 0, []],
  ['Geo2', 'onderstel', 'Joolz', 'Geo2', 'blauw', 'omkeerbaar', 'beschikbaar', '2A', 15, 12, 1.2, [], 0, []],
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

const SEED_IMAGE = path.join(import.meta.dirname, 'assets', 'example_buggy.png');

// Own copy per record, deletes remove files
function seedImage(name) {
  fs.mkdirSync(env.uploads.dir, { recursive: true });
  const filename = `seed-${name}.png`;
  fs.copyFileSync(SEED_IMAGE, path.join(env.uploads.dir, filename));
  return imageUrl(filename);
}

// Category → [label, info]. TODO: info texts from Figma
const features = {
  draagmand: [
    ['Extra opbergruimte', 'Een ruime zitting en extra opbergruimte voor alles wat u onderweg nodig hebt.'],
  ],
  zitje: [
    ['Uitneembare veiligheidsbeugel', 'Een stevige zitting met veiligheidsbeugel die uw kind goed ondersteunt.'],
    ['Afneembare, wasbare bekleding', 'Bekleding die u eraf haalt en wast.'],
  ],
  wielen: [
    ['Geschikt voor zandstrand', 'Grote, stevige wielen die ook over zand rijden.'],
    ['Trap- en stoeprandvriendelijk', 'Wielen die makkelijk over trappen en stoepranden gaan.'],
  ],
  frame: [
    ['Opvouwbaar', 'Een lichte buggy die snel opvouwt.'],
    ['Past in de auto', 'Past opgeplooid in de koffer van de auto.'],
  ],
};

const theme = {
  background1: '#F4EFD7',
  background2: '#95CBBD',
  textOnBackground1: '#2F3130',
  textOnBackground2: '#2F3130',
  textOnButton: '#F4EFD7',
  accent1: '#E6496F',
  accent2: '#95CBBD',
};

const passwordHash = await bcrypt.hash(env.admin.password, 12);

await db.transaction(async () => {
  for (const table of ['rentals', 'orders', 'sessions', 'buggy_features', 'buggies', 'users', 'babytheken', 'features', 'feature_categories', 'settings']) {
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

  const featureIds = {};
  for (const [category, list] of Object.entries(features)) {
    const { id: categoryId } = await db.run('INSERT INTO feature_categories (name) VALUES (?)', category);
    for (const [label, info] of list) {
      ({ id: featureIds[label] } = await db.run('INSERT INTO features (category_id, label, info) VALUES (?, ?, ?)', categoryId, label, info));
    }
  }

  await db.run('UPDATE brands SET last_number = 0');
  const buggyIds = [];
  for (const [i, [name, type, brand, model, color, seatType, status, zone, maxWeightKg, maxRentalMonths,
    pricePerDay, labels, isNew, compatible]] of buggies.entries()) {
    const { id } = await createBuggy({
      intakeId: `INT-${String(i + 1).padStart(3, '0')}`,
      name, type, brand, model, color, seatType, status, zone, maxWeightKg, maxRentalMonths, pricePerDay, isNew,
      description: `${brand} ${model}: ${labels.join(', ').toLowerCase()}.`,
      features: labels.map((label) => featureIds[label]),
      compatibleWith: compatible.map((j) => buggyIds[j]),
    });
    await setBuggyImages(id, [seedImage(`buggy-${i + 1}`)]);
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
