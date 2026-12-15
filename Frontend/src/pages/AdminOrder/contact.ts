import type { OrderContactInput, OrderDetail } from "@/api/types";
import { formatPhone } from "@/lib/format";

/** The contact details as the form shows them. */
export function contactOf(order: OrderDetail): Required<OrderContactInput> {
  return { contactName: order.contactName, email: order.email, phone: formatPhone(order.phone) };
}

/**
 * Only the fields that differ from the order, as the API wants them. An untouched field is left out,
 * so an old phone number in another format doesn't block correcting the name.
 */
export function contactChanges(order: OrderDetail, contact: Required<OrderContactInput>): OrderContactInput {
  const stored = contactOf(order);
  const changes: OrderContactInput = {};
  if (contact.contactName !== stored.contactName) changes.contactName = contact.contactName;
  if (contact.email !== stored.email) changes.email = contact.email;
  if (contact.phone !== stored.phone) changes.phone = contact.phone.replace(/ /g, "");
  return changes;
}

/** Same rule as the backend (models/orders.js): nothing is erased until every rental is over. */
export function hasRunningRental(order: OrderDetail): boolean {
  return order.rentals.some((r) => r.status !== "afgerond" && r.status !== "geannuleerd");
}
