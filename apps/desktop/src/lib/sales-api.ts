import {
  createCreditNoteInputSchema, createCustomerInputSchema, createSalesOrderInputSchema, creditNoteSchema, customerSchema, invoiceFiltersSchema, invoiceSchema,
  salesOrderFiltersSchema, salesOrderSchema, updateCustomerInputSchema,
  type CreateCustomerInputDto, type CreateSalesOrderInputDto, type UpdateCustomerInputDto
} from "@yabil/contracts";
import { z } from "zod";
import { requestAuthenticatedJson } from "./api-client";

export async function listCustomers() { return requestAuthenticatedJson("/customers", { method: "GET" }, z.array(customerSchema)); }
export async function createCustomer(input: CreateCustomerInputDto) { return requestAuthenticatedJson("/customers", { method: "POST", body: JSON.stringify(createCustomerInputSchema.parse(input)) }, customerSchema); }
export async function updateCustomer(customerId: string, input: UpdateCustomerInputDto) { return requestAuthenticatedJson(`/customers/${customerId}`, { method: "PATCH", body: JSON.stringify(updateCustomerInputSchema.parse(input)) }, customerSchema); }
export async function listSalesOrders(filters: z.input<typeof salesOrderFiltersSchema> = {}) { return requestAuthenticatedJson(`/sales-orders${queryString(salesOrderFiltersSchema.parse(filters))}`, { method: "GET" }, z.array(salesOrderSchema)); }
export async function getSalesOrder(id: string) { return requestAuthenticatedJson(`/sales-orders/${id}`, { method: "GET" }, salesOrderSchema); }
export async function createSalesOrder(input: CreateSalesOrderInputDto) { return requestAuthenticatedJson("/sales-orders", { method: "POST", body: JSON.stringify(createSalesOrderInputSchema.parse(input)) }, salesOrderSchema); }
export async function updateSalesOrder(id: string, input: CreateSalesOrderInputDto) { return requestAuthenticatedJson(`/sales-orders/${id}`, { method: "PATCH", body: JSON.stringify(createSalesOrderInputSchema.parse(input)) }, salesOrderSchema); }
export async function confirmSalesOrder(id: string) { return requestAuthenticatedJson(`/sales-orders/${id}/confirm`, { method: "POST" }, invoiceSchema); }
export async function listInvoices(filters: z.input<typeof invoiceFiltersSchema> = {}) { return requestAuthenticatedJson(`/invoices${queryString(invoiceFiltersSchema.parse(filters))}`, { method: "GET" }, z.array(invoiceSchema)); }
export async function getInvoice(id: string) { return requestAuthenticatedJson(`/invoices/${id}`, { method: "GET" }, invoiceSchema); }
export async function listCreditNotes(invoiceId: string) { return requestAuthenticatedJson(`/invoices/${invoiceId}/credit-notes`, { method: "GET" }, z.array(creditNoteSchema)); }
export async function createCreditNote(invoiceId: string, input: z.input<typeof createCreditNoteInputSchema>) { return requestAuthenticatedJson(`/invoices/${invoiceId}/credit-notes`, { method: "POST", body: JSON.stringify(createCreditNoteInputSchema.parse(input)) }, creditNoteSchema); }

function queryString(filters: { customerId?: string | undefined; limit?: number | undefined; offset?: number | undefined; search?: string | undefined }) { const query = new URLSearchParams(); if (filters.customerId) query.set("customerId", filters.customerId); if (filters.search) query.set("search", filters.search); if (filters.limit) query.set("limit", String(filters.limit)); if (filters.offset) query.set("offset", String(filters.offset)); return query.size ? `?${query.toString()}` : ""; }
