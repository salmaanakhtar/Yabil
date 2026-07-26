import {
  createGrvInputSchema,
  createSupplierInputSchema,
  grvFiltersSchema,
  grvSchema,
  supplierSchema,
  updateSupplierInputSchema,
  type CreateGrvInputDto,
  type CreateSupplierInputDto,
  type UpdateSupplierInputDto
} from "@yabil/contracts";
import { z } from "zod";

import { requestAuthenticatedJson } from "./api-client";

export async function listSuppliers() {
  return requestAuthenticatedJson("/suppliers", { method: "GET" }, z.array(supplierSchema));
}

export async function createSupplier(input: CreateSupplierInputDto) {
  return requestAuthenticatedJson(
    "/suppliers",
    { body: JSON.stringify(createSupplierInputSchema.parse(input)), method: "POST" },
    supplierSchema
  );
}

export async function updateSupplier(supplierId: string, input: UpdateSupplierInputDto) {
  return requestAuthenticatedJson(
    `/suppliers/${supplierId}`,
    { body: JSON.stringify(updateSupplierInputSchema.parse(input)), method: "PATCH" },
    supplierSchema
  );
}

export async function listGrvs(filters: z.input<typeof grvFiltersSchema>) {
  const parsed = grvFiltersSchema.parse(filters);
  const query = new URLSearchParams();
  if (parsed.search) query.set("search", parsed.search);
  if (parsed.status) query.set("status", parsed.status);
  if (parsed.supplierId) query.set("supplierId", parsed.supplierId);
  if (parsed.limit) query.set("limit", String(parsed.limit));
  if (parsed.offset) query.set("offset", String(parsed.offset));
  const suffix = query.size ? `?${query.toString()}` : "";
  return requestAuthenticatedJson(`/grvs${suffix}`, { method: "GET" }, z.array(grvSchema));
}

export async function getGrv(grvId: string) {
  return requestAuthenticatedJson(`/grvs/${grvId}`, { method: "GET" }, grvSchema);
}

export async function createGrv(input: CreateGrvInputDto) {
  return requestAuthenticatedJson(
    "/grvs",
    { body: JSON.stringify(createGrvInputSchema.parse(input)), method: "POST" },
    grvSchema
  );
}

export async function updateGrv(grvId: string, input: CreateGrvInputDto) {
  return requestAuthenticatedJson(
    `/grvs/${grvId}`,
    { body: JSON.stringify(createGrvInputSchema.parse(input)), method: "PATCH" },
    grvSchema
  );
}

export async function voidGrv(grvId: string) {
  return requestAuthenticatedJson(`/grvs/${grvId}/void`, { method: "POST" }, grvSchema);
}
