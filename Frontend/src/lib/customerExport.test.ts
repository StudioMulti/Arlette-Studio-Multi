import { describe, expect, it } from "vitest";
import type { CustomerDetail, OrderDetail } from "@/api/types";
import { customerSheets, matchesCustomer } from "./customerExport";

const order: OrderDetail = {
  id: 7, contactName: "Zoë Maes", email: "zoe@example.com", phone: "+32470123456", babytheek: null, volunteer: null,
  createdAt: "2026-03-01T12:00:00.000Z", anonymisedAt: null,
  rentals: [{
    id: 1, buggy: { id: 3, code: "PLBUG001", name: "Prima" }, startDate: "2026-03-10", endDate: "2026-04-10", months: 1,
    status: "afgerond", price: 15.6, returnedAt: null,
  }],
};
const customer: CustomerDetail = {
  id: 7, contactName: "Zoë Maes", email: "zoe@example.com", phone: "+32470123456", otherNames: ["Tom Claes"],
  orderIds: [7, 5], lastOrderAt: order.createdAt, orders: [order, { ...order, id: 5, contactName: "Tom Claes" }],
};

describe("customerSheets", () => {
  const value = (cell: unknown) => (cell && typeof cell === "object" && "value" in cell ? cell.value : cell);
  const [details, rentals] = customerSheets(customer).map((s) => s.rows.map((row) => row.map(value)));

  it("has the contact details of each order", () => {
    expect(details.slice(1)).toEqual([
      [7, new Date("2026-03-01"), "Zoë Maes", "zoe@example.com", "+32470123456", null, null],
      [5, new Date("2026-03-01"), "Tom Claes", "zoe@example.com", "+32470123456", null, null],
    ]);
  });

  it("has every rental with its order number", () => {
    expect(rentals).toHaveLength(3);
    expect(rentals[2]).toEqual([
      5, "Prima", "PLBUG001", new Date("2026-03-10"), new Date("2026-04-10"), "Afgerond", null, 15.6,
    ]);
  });
});

it.each([
  ["", true], ["zoë", true], ["claes", true], ["ZOE@", true], ["470 12 34", true], ["jan", false],
])("matchesCustomer %j is %s", (query, expected) => {
  expect(matchesCustomer(customer, query)).toBe(expected);
});
