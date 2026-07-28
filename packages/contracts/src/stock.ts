import { z } from "zod";

const PRICE_TIER_KEYS = ["p1", "p2", "p3", "p4", "p5"] as const;

const entityStatusSchema = z.enum(["active", "inactive"]);
const userRoleSchema = z.enum(["admin", "standard_user", "stock_manager"]);
const priceTierKeySchema = z.enum(PRICE_TIER_KEYS);
const stockTransactionTypeSchema = z.enum(["grv_receipt", "invoice_issue", "opening_balance"]);

const nonNegativeMoneySchema = z.number().finite().min(0);
const nonNegativeQuantitySchema = z.number().finite().min(0);

export const departmentSchema = z.object({
  code: z.string().trim().min(1),
  companyId: z.string().trim().min(1),
  createdAt: z.string().datetime(),
  id: z.string().trim().min(1),
  name: z.string().trim().min(1),
  status: entityStatusSchema,
  updatedAt: z.string().datetime()
});

export const createDepartmentInputSchema = departmentSchema.pick({
  code: true,
  name: true
});

export const parentItemSchema = z.object({
  companyId: z.string().trim().min(1),
  createdAt: z.string().datetime(),
  departmentId: z.string().trim().min(1),
  id: z.string().trim().min(1),
  itemName: z.string().trim().min(1),
  status: entityStatusSchema,
  updatedAt: z.string().datetime()
});

export const createParentItemInputSchema = z.object({
  departmentId: z.string().trim().min(1),
  itemName: z.string().trim().min(1)
});

export const updateParentItemInputSchema = createParentItemInputSchema
  .partial()
  .extend({
    status: entityStatusSchema.optional()
  })
  .refine((value) => Object.keys(value).length > 0, {
    message: "At least one parent item field must be provided."
  });

export const variantAttributeSchema = z.object({
  name: z.string().trim().min(1),
  value: z.string().trim().min(1)
});

export const packagingDefinitionSchema = z.object({
  baseUom: z.string().trim().min(1),
  conversionFactor: z.number().finite().gt(0),
  packLabel: z.string().trim().min(1)
});

export const inclusivePriceInputSchema = z.object({
  p1: nonNegativeMoneySchema,
  p2: nonNegativeMoneySchema,
  p3: nonNegativeMoneySchema,
  p4: nonNegativeMoneySchema,
  p5: nonNegativeMoneySchema
});

export const priceValueSchema = z.object({
  excl: nonNegativeMoneySchema,
  incl: nonNegativeMoneySchema
});

export const priceBookSchema = z.record(priceTierKeySchema, priceValueSchema);

export const stockSkuSchema = z.object({
  barcode: z.string().trim().min(1),
  companyId: z.string().trim().min(1),
  createdAt: z.string().datetime(),
  description: z.string().trim().min(1),
  firstPurchasedAt: z.string().datetime().nullable(),
  firstSoldAt: z.string().datetime().nullable(),
  id: z.string().trim().min(1),
  lastCost: nonNegativeMoneySchema,
  lastPurchasedAt: z.string().datetime().nullable(),
  lastSaleAt: z.string().datetime().nullable().optional(),
  lastSalePriceExcl: nonNegativeMoneySchema.nullable().optional(),
  lastSalePriceIncl: nonNegativeMoneySchema.nullable().optional(),
  lastSoldAt: z.string().datetime().nullable(),
  packaging: packagingDefinitionSchema,
  parentItemId: z.string().trim().min(1),
  prices: priceBookSchema,
  quantityOnHand: nonNegativeQuantitySchema,
  baseUnitQuantity: nonNegativeQuantitySchema,
  status: entityStatusSchema,
  stockCode: z.string().trim().min(1),
  supplierId: z.string().trim().min(1).nullable(),
  supplierReference: z.string().trim().min(1).nullable(),
  updatedAt: z.string().datetime(),
  variantAttributes: z.array(variantAttributeSchema)
});

export const createStockSkuInputSchema = z.object({
  barcode: z.string().trim().min(1),
  description: z.string().trim().min(1),
  lastCost: nonNegativeMoneySchema,
  packaging: packagingDefinitionSchema,
  parentItemId: z.string().trim().min(1),
  pricesIncl: inclusivePriceInputSchema,
  stockCode: z.string().trim().min(1),
  supplierId: z.string().trim().min(1).nullable().optional(),
  supplierReference: z.string().trim().min(1).nullable().optional(),
  variantAttributes: z.array(variantAttributeSchema)
});

export const updateStockSkuInputSchema = createStockSkuInputSchema
  .partial()
  .extend({
    status: entityStatusSchema.optional()
  })
  .refine((value) => Object.keys(value).length > 0, {
    message: "At least one SKU field must be provided."
  });

export const openingBalanceInputSchema = z.object({
  note: z.string().trim().min(1).nullable().optional(),
  occurredAt: z.string().datetime(),
  quantity: nonNegativeQuantitySchema,
  unitCost: nonNegativeMoneySchema
});

export const grvReceiptInputSchema = z.object({
  note: z.string().trim().min(1).nullable().optional(),
  occurredAt: z.string().datetime(),
  quantity: z.number().finite().gt(0),
  referenceId: z.string().trim().min(1).nullable().optional(),
  referenceNumber: z.string().trim().min(1).nullable().optional(),
  unitCost: nonNegativeMoneySchema
});

export const invoiceIssueInputSchema = z.object({
  note: z.string().trim().min(1).nullable().optional(),
  occurredAt: z.string().datetime(),
  quantity: z.number().finite().gt(0),
  referenceId: z.string().trim().min(1).nullable().optional(),
  referenceNumber: z.string().trim().min(1).nullable().optional()
  ,unitSalePriceExcl: nonNegativeMoneySchema.nullable().optional()
  ,unitSalePriceIncl: nonNegativeMoneySchema.nullable().optional()
});

export const stockTransactionSchema = z.object({
  id: z.string().trim().min(1),
  companyId: z.string().trim().min(1),
  createdAt: z.string().datetime(),
  note: z.string().trim().min(1).nullable(),
  occurredAt: z.string().datetime(),
  quantity: nonNegativeQuantitySchema,
  referenceId: z.string().trim().min(1).nullable(),
  referenceNumber: z.string().trim().min(1).nullable(),
  skuId: z.string().trim().min(1),
  type: stockTransactionTypeSchema,
  unitCost: nonNegativeMoneySchema.nullable()
});

export const stockHistorySummarySchema = z.object({
  currentOnHand: nonNegativeQuantitySchema,
  firstPurchasedAt: z.string().datetime().nullable(),
  firstSoldAt: z.string().datetime().nullable(),
  lastPurchasedAt: z.string().datetime().nullable(),
  lastSoldAt: z.string().datetime().nullable()
});

export const stockMasterRowSchema = z.object({
  barcode: z.string().trim().min(1),
  currentOnHand: nonNegativeQuantitySchema,
  departmentId: z.string().trim().min(1),
  departmentName: z.string().trim().min(1),
  description: z.string().trim().min(1),
  itemName: z.string().trim().min(1),
  lastCost: nonNegativeMoneySchema,
  parentItemId: z.string().trim().min(1),
  prices: priceBookSchema,
  skuId: z.string().trim().min(1),
  status: entityStatusSchema,
  stockCode: z.string().trim().min(1),
  supplierReference: z.string().trim().min(1).nullable()
});

export const stockMasterFiltersSchema = z.object({
  departmentId: z.string().trim().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(500).optional(),
  offset: z.coerce.number().int().min(0).optional(),
  search: z.string().trim().min(1).optional(),
  sortBy: z.enum(["department", "description", "stockCode"]).optional(),
  status: z.enum(["active", "inactive", "all"]).optional()
});

export const companyContextHeadersSchema = z.object({
  "x-company-id": z.string().trim().min(1),
  "x-user-role": userRoleSchema.optional()
});

export type DepartmentDto = z.infer<typeof departmentSchema>;
export type CreateDepartmentInputDto = z.infer<typeof createDepartmentInputSchema>;
export type ParentItemDto = z.infer<typeof parentItemSchema>;
export type CreateParentItemInputDto = z.infer<typeof createParentItemInputSchema>;
export type UpdateParentItemInputDto = z.infer<typeof updateParentItemInputSchema>;
export type VariantAttributeDto = z.infer<typeof variantAttributeSchema>;
export type PackagingDefinitionDto = z.infer<typeof packagingDefinitionSchema>;
export type PriceBookDto = z.infer<typeof priceBookSchema>;
export type CreateStockSkuInputDto = z.infer<typeof createStockSkuInputSchema>;
export type UpdateStockSkuInputDto = z.infer<typeof updateStockSkuInputSchema>;
export type StockSkuDto = z.infer<typeof stockSkuSchema>;
export type StockMasterRowDto = z.infer<typeof stockMasterRowSchema>;
export type OpeningBalanceInputDto = z.infer<typeof openingBalanceInputSchema>;
export type GrvReceiptInputDto = z.infer<typeof grvReceiptInputSchema>;
export type InvoiceIssueInputDto = z.infer<typeof invoiceIssueInputSchema>;
export type StockTransactionDto = z.infer<typeof stockTransactionSchema>;
export type StockHistorySummaryDto = z.infer<typeof stockHistorySummarySchema>;
export type CompanyContextHeadersDto = z.infer<typeof companyContextHeadersSchema>;
