import { api } from "./client";
import type { Customer, CustomerDetail } from "./types";

/** Every family with an order that isn't erased, latest order first (admin). */
export function getCustomers(): Promise<Customer[]> {
  return api<Customer[]>("/api/customers");
}

/** One family with all its orders; `id` is any of its order ids (admin). */
export function getCustomer(id: number): Promise<CustomerDetail> {
  return api<CustomerDetail>(`/api/customers/${id}`);
}
