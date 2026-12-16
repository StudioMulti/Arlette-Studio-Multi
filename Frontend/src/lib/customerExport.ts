import type { Customer, CustomerDetail, OrderDetail } from "@/api/types";
import { day, euros, localDay, sheet, text, type Column, type ExcelSheet } from "./excel";
import { rentalStatusLabels } from "./labels";

type Rental = OrderDetail["rentals"][number] & { orderId: number };

// Per order: the details can differ between orders
const ORDER_COLUMNS: Column<OrderDetail>[] = [
  { header: "Bestelling", width: 12, value: (o) => o.id },
  { header: "Geplaatst op", width: 14, value: (o) => localDay(o.createdAt) },
  { header: "Contactnaam", width: 24, value: (o) => text(o.contactName) },
  { header: "E-mail", width: 30, value: (o) => text(o.email) },
  { header: "Telefoonnummer", width: 18, value: (o) => text(o.phone) },
  { header: "Babytheek", width: 22, value: (o) => text(o.babytheek) },
  { header: "Vrijwilliger", width: 22, value: (o) => text(o.volunteer?.name) },
];

const RENTAL_COLUMNS: Column<Rental>[] = [
  { header: "Bestelling", width: 12, value: (r) => r.orderId },
  { header: "Buggy", width: 24, value: (r) => text(r.buggy.name) },
  { header: "Code", width: 12, value: (r) => text(r.buggy.code) },
  { header: "Van", width: 12, value: (r) => day(r.startDate) },
  { header: "Tot", width: 12, value: (r) => day(r.endDate) },
  { header: "Status", width: 22, value: (r) => text(rentalStatusLabels[r.status]) },
  { header: "Terug op", width: 12, value: (r) => day(r.returnedAt) },
  { header: "Prijs", width: 12, value: (r) => euros(r.price) },
];

/** Everything we hold about one family. */
export function customerSheets({ orders }: CustomerDetail): ExcelSheet[] {
  return [
    sheet("Gegevens", ORDER_COLUMNS, orders),
    sheet("Verhuringen", RENTAL_COLUMNS, orders.flatMap((o) => o.rentals.map((r) => ({ ...r, orderId: o.id })))),
  ];
}

/** Matches name (also an earlier one), email or phone; spaces in a phone number don't matter. */
export function matchesCustomer(customer: Customer, query: string): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  const digits = q.replace(/\s/g, "");
  return (
    [customer.contactName, customer.email, ...customer.otherNames].some((v) => v.toLowerCase().includes(q)) ||
    customer.phone.replace(/\s/g, "").includes(digits)
  );
}
