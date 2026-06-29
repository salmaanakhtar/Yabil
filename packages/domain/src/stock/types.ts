import type { PRICE_TIER_KEYS } from "./constants.js";

export type EntityStatus = "active" | "inactive";
export type UserRole = "admin" | "standard_user";
export type PriceTierKey = (typeof PRICE_TIER_KEYS)[number];
export type StockMasterSortKey = "department" | "description" | "stockCode";

export interface Department {
  id: string;
  companyId: string;
  code: string;
  createdAt: string;
  name: string;
  status: EntityStatus;
  updatedAt: string;
}

export interface ParentItem {
  id: string;
  companyId: string;
  createdAt: string;
  departmentId: string;
  itemName: string;
  status: EntityStatus;
  updatedAt: string;
}

export interface VariantAttribute {
  name: string;
  value: string;
}

export interface PackagingDefinition {
  baseUom: string;
  conversionFactor: number;
  packLabel: string;
}

export interface PriceValue {
  excl: number;
  incl: number;
}

export type PriceBook = Record<PriceTierKey, PriceValue>;

export interface StockSku {
  id: string;
  barcode: string;
  companyId: string;
  createdAt: string;
  description: string;
  firstPurchasedAt: string | null;
  firstSoldAt: string | null;
  lastCost: number;
  lastPurchasedAt: string | null;
  lastSoldAt: string | null;
  packaging: PackagingDefinition;
  parentItemId: string;
  prices: PriceBook;
  quantityOnHand: number;
  baseUnitQuantity: number;
  status: EntityStatus;
  stockCode: string;
  supplierId: string | null;
  supplierReference: string | null;
  updatedAt: string;
  variantAttributes: VariantAttribute[];
}

export interface OpeningBalanceEntry {
  id: string;
  companyId: string;
  createdAt: string;
  note: string | null;
  occurredAt: string;
  quantity: number;
  skuId: string;
  type: "opening_balance";
  unitCost: number;
}

export interface StockHistorySummary {
  currentOnHand: number;
  firstPurchasedAt: string | null;
  firstSoldAt: string | null;
  lastPurchasedAt: string | null;
  lastSoldAt: string | null;
}

export interface StockMasterRow {
  barcode: string;
  currentOnHand: number;
  departmentId: string;
  departmentName: string;
  description: string;
  itemName: string;
  parentItemId: string;
  prices: PriceBook;
  skuId: string;
  status: EntityStatus;
  stockCode: string;
  supplierReference: string | null;
}

export interface CreateDepartmentInput {
  code: string;
  name: string;
}

export interface CreateParentItemInput {
  departmentId: string;
  itemName: string;
}

export interface UpdateParentItemInput {
  departmentId?: string;
  itemName?: string;
  status?: EntityStatus;
}

export interface CreateStockSkuInput {
  barcode: string;
  description: string;
  lastCost: number;
  packaging: PackagingDefinition;
  parentItemId: string;
  pricesIncl: Record<PriceTierKey, number>;
  stockCode: string;
  supplierId?: string | null;
  supplierReference?: string | null;
  variantAttributes: VariantAttribute[];
}

export interface UpdateStockSkuInput {
  barcode?: string;
  description?: string;
  lastCost?: number;
  packaging?: PackagingDefinition;
  parentItemId?: string;
  pricesIncl?: Record<PriceTierKey, number>;
  status?: EntityStatus;
  stockCode?: string;
  supplierId?: string | null;
  supplierReference?: string | null;
  variantAttributes?: VariantAttribute[];
}

export interface OpeningBalanceInput {
  note?: string | null;
  occurredAt: string;
  quantity: number;
  unitCost: number;
}

export interface StockMasterFilters {
  departmentId?: string;
  search?: string;
  sortBy?: StockMasterSortKey;
  status?: EntityStatus | "all";
}
