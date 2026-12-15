import { api } from "./client";
import type { Order, OrderContactInput, OrderDetail, OrderRequest } from "./types";

export function createOrder(request: OrderRequest): Promise<Order> {
  return api<Order>("/api/orders", { method: "POST", json: request });
}

/** Everything we hold about one order and its family (admin). */
export function getOrder(id: number): Promise<OrderDetail> {
  return api<OrderDetail>(`/api/orders/${id}`);
}

/**
 * The data a family can ask for. Fetched like any other call (login cookie, backend on another origin, errors in Dutch)
 * and saved with lib/download.ts; a plain link to the endpoint would show a raw error page when it fails.
 */
export function getOrderExport(id: number): Promise<OrderDetail> {
  return api<OrderDetail>(`/api/orders/${id}/export`);
}

/** Corrects the given contact fields; 409 once erased. */
export function updateOrderContact(id: number, contact: OrderContactInput): Promise<OrderDetail> {
  return api<OrderDetail>(`/api/orders/${id}`, { method: "PATCH", json: contact });
}

/** Erases the family's contact details for good; 409 while a rental is running. */
export function eraseOrderData(id: number): Promise<void> {
  return api<void>(`/api/orders/${id}/personal-data`, { method: "DELETE" });
}
