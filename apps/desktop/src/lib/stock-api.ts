import {
  createDepartmentInputSchema,
  createParentItemInputSchema,
  createStockSkuInputSchema,
  departmentSchema,
  openingBalanceInputSchema,
  parentItemSchema,
  stockHistorySummarySchema,
  stockMasterFiltersSchema,
  stockMasterRowSchema,
  stockSkuSchema,
  updateStockSkuInputSchema,
  type CreateDepartmentInputDto,
  type CreateParentItemInputDto,
  type CreateStockSkuInputDto,
  type OpeningBalanceInputDto,
  type StockMasterRowDto,
  type StockSkuDto,
  type UpdateStockSkuInputDto
} from "@yabil/contracts";
import { z } from "zod";

import { requestAuthenticatedJson } from "./api-client";

const stockMasterFiltersClientSchema = stockMasterFiltersSchema.extend({
  departmentId: stockMasterFiltersSchema.shape.departmentId.or(z.literal("all")).optional()
});

export type StockMasterFiltersClient = z.infer<typeof stockMasterFiltersClientSchema>;

export async function listDepartments() {
  return apiRequest("/departments", {
    method: "GET"
  }, z.array(departmentSchema));
}

export async function createDepartment(input: CreateDepartmentInputDto) {
  return apiRequest("/departments", {
    body: JSON.stringify(createDepartmentInputSchema.parse(input)),
    method: "POST"
  }, departmentSchema);
}

export async function listParentItems() {
  return apiRequest("/parent-items", {
    method: "GET"
  }, z.array(parentItemSchema));
}

export async function createParentItem(input: CreateParentItemInputDto) {
  return apiRequest("/parent-items", {
    body: JSON.stringify(createParentItemInputSchema.parse(input)),
    method: "POST"
  }, parentItemSchema);
}

export async function listStockMasterRows(filters: StockMasterFiltersClient) {
  const query = new URLSearchParams();
  const parsed = stockMasterFiltersClientSchema.parse(filters);

  if (parsed.search) {
    query.set("search", parsed.search);
  }

  if (parsed.sortBy) {
    query.set("sortBy", parsed.sortBy);
  }

  if (parsed.status) {
    query.set("status", parsed.status);
  }

  if (parsed.departmentId && parsed.departmentId !== "all") {
    query.set("departmentId", parsed.departmentId);
  }

  if (parsed.limit) {
    query.set("limit", String(parsed.limit));
  }

  if (parsed.offset) {
    query.set("offset", String(parsed.offset));
  }

  const suffix = query.size > 0 ? `?${query.toString()}` : "";

  return apiRequest(`/stock-skus${suffix}`, {
    method: "GET"
  }, z.array(stockMasterRowSchema));
}

export async function getStockSku(skuId: string) {
  return apiRequest(`/stock-skus/${skuId}`, {
    method: "GET"
  }, stockSkuSchema);
}

export async function createStockSku(input: CreateStockSkuInputDto) {
  return apiRequest("/stock-skus", {
    body: JSON.stringify(createStockSkuInputSchema.parse(input)),
    method: "POST"
  }, stockSkuSchema);
}

export async function updateStockSku(skuId: string, input: UpdateStockSkuInputDto) {
  return apiRequest(`/stock-skus/${skuId}`, {
    body: JSON.stringify(updateStockSkuInputSchema.parse(input)),
    method: "PATCH"
  }, stockSkuSchema);
}

export async function getHistorySummary(skuId: string) {
  return apiRequest(`/stock-skus/${skuId}/history-summary`, {
    method: "GET"
  }, stockHistorySummarySchema);
}

export async function recordOpeningBalance(skuId: string, input: OpeningBalanceInputDto) {
  return apiRequest(`/stock-skus/${skuId}/opening-balance`, {
    body: JSON.stringify(openingBalanceInputSchema.parse(input)),
    method: "POST"
  }, stockHistorySummarySchema);
}

export async function deactivateStockSku(skuId: string) {
  return apiRequest(`/stock-skus/${skuId}/deactivate`, {
    method: "POST"
  }, stockSkuSchema);
}

async function apiRequest<TOutput>(
  path: string,
  init: RequestInit,
  schema: z.ZodType<TOutput>
): Promise<TOutput> {
  return requestAuthenticatedJson(path, init, schema);
}

export interface StockWorkbenchLookups {
  departments: Awaited<ReturnType<typeof listDepartments>>;
  parentItems: Awaited<ReturnType<typeof listParentItems>>;
  rows: StockMasterRowDto[];
  selectedSku: StockSkuDto | null;
}
