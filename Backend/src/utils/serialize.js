import { toEuros } from './money.js';
import { rentalEnd } from '../constants/rental.js';
import { daysBetween } from './dates.js';

export function serializeUser(row) {
  return { id: row.id, role: row.role, firstName: row.first_name, lastName: row.last_name };
}

/** The logged-in user's own account (login, /api/me). Email only for staff; a vrijwilliger logs in with a code. */
export function serializeMe(row) {
  return {
    ...serializeUser(row),
    photo: row.photo ?? null,
    email: row.role === 'vrijwilliger' ? null : (row.email ?? null),
  };
}

export function serializeVolunteer(row) {
  return {
    id: row.id,
    firstName: row.first_name,
    lastName: row.last_name,
    code: row.code,
    municipality: row.municipality,
    babytheekId: row.babytheek_id ?? null,
    photo: row.photo,
  };
}

export function serializeBuggy(row) {
  return {
    id: row.id,
    code: row.code,
    intakeId: row.intake_id,
    name: row.name,
    type: row.type,
    categories: row.categories,
    brand: row.brand,
    model: row.model,
    color: row.color,
    seatType: row.seat_type,
    status: row.status,
    zone: row.zone,
    maxWeightKg: row.max_weight_kg,
    maxRentalMonths: row.max_rental_months,
    compatibleWith: row.compatibleWith,
    pricePerDay: toEuros(row.price_per_day),
    description: row.description,
    images: JSON.parse(row.images),
    needsRepair: Boolean(row.needs_repair),
    needsCleaning: Boolean(row.needs_cleaning),
    repairDone: Boolean(row.repair_done),
    cleaningDone: Boolean(row.cleaning_done),
    scrappedAt: row.scrapped_at ?? null,
    scrapReason: row.scrap_reason ?? null,
    statusBeforeScrap: row.status_before_scrap ?? null,
    createdAt: row.created_at,
  };
}

/**
 * A rental for the werkplaats, joined with its buggy (columns prefixed `buggy_`).
 * A technieker gets what is needed to hand over the buggy: name and phone, no email or prices.
 */
export function serializeStaffRental(row, role) {
  const rental = {
    id: row.id,
    orderId: row.order_id,
    status: row.status,
    startDate: row.start_date,
    endDate: rentalEnd(row),
    returnedAt: row.returned_at,
    contactName: row.contact_name,
    phone: row.phone,
    babytheek: row.babytheek_name ?? null, // babytheek of the order; null = none
    municipality: row.municipality ?? '',  // gemeente of the volunteer who ordered; '' = unknown
    buggy: {
      id: row.buggy_id,
      code: row.buggy_code,
      name: row.buggy_name,
      intakeId: row.buggy_intake_id,
      zone: row.buggy_zone,
      status: row.buggy_status,
    },
  };
  if (role !== 'admin') return rental;
  return {
    ...rental,
    email: row.email,
    months: row.months,
    days: row.months ? daysBetween(row.start_date, rentalEnd(row)) : null,
    pricePerDay: row.price_per_day == null ? null : toEuros(row.price_per_day),
    price: row.price == null ? null : toEuros(row.price),
  };
}

/** An order with its family and rentals (models/orders.js → findOrder), for an admin answering a GDPR request. */
export function serializeOrder(row) {
  return {
    id: row.id,
    contactName: row.contact_name,
    email: row.email,
    phone: row.phone,
    babytheek: row.babytheek_name ?? null,
    volunteer: row.volunteer_id == null
      ? null
      : { id: row.volunteer_id, name: [row.first_name, row.last_name].filter(Boolean).join(' ') },
    createdAt: row.created_at,
    anonymisedAt: row.anonymised_at ?? null,
    rentals: row.rentals.map((r) => ({
      id: r.id,
      buggy: { id: r.buggy_id, code: r.buggy_code, name: r.buggy_name },
      startDate: r.start_date,
      endDate: rentalEnd(r),
      months: r.months,
      status: r.status,
      price: r.price == null ? null : toEuros(r.price),
      returnedAt: r.returned_at,
    })),
  };
}
