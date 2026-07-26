import { z } from "zod";

const priceTierKeySchema = z.enum(["p1", "p2", "p3", "p4", "p5"]);
const nonNegativeMoneySchema = z.number().finite().min(0);
const balanceSchema = z.number().finite();
const positiveQuantitySchema = z.number().finite().gt(0);
const nullableText = z.string().trim().min(1).nullable();

const priceUpdatesSchema = z
  .object({
    p1: nonNegativeMoneySchema.optional(),
    p2: nonNegativeMoneySchema.optional(),
    p3: nonNegativeMoneySchema.optional(),
    p4: nonNegativeMoneySchema.optional(),
    p5: nonNegativeMoneySchema.optional()
  })
  .default({});

export const supplierSchema = z.object({
  billingAddress: nullableText.optional().default(null),
  code: z.string().trim().min(1),
  companyId: z.string().trim().min(1),
  contactName: nullableText.optional().default(null),
  createdAt: z.string().datetime(),
  email: nullableText.optional().default(null),
  id: z.string().trim().min(1),
  name: z.string().trim().min(1),
  note: nullableText.optional().default(null),
  openingBalance: nonNegativeMoneySchema.optional().default(0),
  openingBalanceAt: z.string().datetime().optional().default("1970-01-01T00:00:00.000Z"),
  openingBalanceExcl: nonNegativeMoneySchema.optional().default(0),
  outstandingBalance: balanceSchema.optional().default(0),
  outstandingBalanceExcl: balanceSchema.optional().default(0),
  phone: nullableText.optional().default(null),
  physicalAddress: nullableText.optional().default(null),
  remittanceAddress: nullableText.optional().default(null),
  status: z.enum(["active", "inactive"]).optional().default("active"),
  tradingName: nullableText.optional().default(null),
  updatedAt: z.string().datetime()
  ,vatNumber: nullableText.optional().default(null)
});

export const createSupplierInputSchema = supplierSchema.pick({
  billingAddress: true, code: true, contactName: true, email: true, name: true, note: true,
  openingBalance: true, openingBalanceAt: true, phone: true, physicalAddress: true,
  remittanceAddress: true, tradingName: true, vatNumber: true
}).extend({
  openingBalance: nonNegativeMoneySchema.optional().default(0),
  openingBalanceAt: z.string().datetime().optional().default(() => new Date().toISOString())
});
export const updateSupplierInputSchema = createSupplierInputSchema
  .partial()
  .extend({ status: z.enum(["active", "inactive"]).optional() })
  .refine((input) => Object.keys(input).length > 0, "At least one supplier field is required.");

const grvLineInputObjectSchema = z.object({
    priceUpdatesIncl: priceUpdatesSchema.optional(),
    quantity: positiveQuantitySchema,
    skuId: z.string().trim().min(1),
    unitCostExcl: nonNegativeMoneySchema.optional(),
    unitCostIncl: nonNegativeMoneySchema.optional()
  });

export const grvLineInputSchema = grvLineInputObjectSchema
  .refine((line) => line.unitCostExcl !== undefined || line.unitCostIncl !== undefined, {
    message: "Enter received cost excluding or including VAT."
  });

export const createGrvInputSchema = z.object({
  lines: z.array(grvLineInputSchema).min(1),
  note: z.string().trim().min(1).nullable().optional(),
  receivedAt: z.string().datetime(),
  supplierId: z.string().trim().min(1),
  supplierReference: z.string().trim().min(1)
});

export const grvLineSchema = grvLineInputObjectSchema.extend({
  id: z.string().trim().min(1),
  priceUpdatesIncl: priceUpdatesSchema,
  skuDescription: z.string().trim().min(1),
  stockCode: z.string().trim().min(1),
  unitCostExcl: nonNegativeMoneySchema,
  unitCostIncl: nonNegativeMoneySchema,
  vatAmount: nonNegativeMoneySchema
});

export const grvSchema = z.object({
  companyId: z.string().trim().min(1),
  createdAt: z.string().datetime(),
  grvNumber: z.string().trim().min(1),
  id: z.string().trim().min(1),
  lines: z.array(grvLineSchema),
  note: z.string().trim().min(1).nullable(),
  receivedAt: z.string().datetime(),
  status: z.enum(["posted", "voided"]),
  subtotalExcl: nonNegativeMoneySchema,
  supplierId: z.string().trim().min(1),
  supplierName: z.string().trim().min(1),
  supplierReference: z.string().trim().min(1),
  totalIncl: nonNegativeMoneySchema,
  updatedAt: z.string().datetime(),
  vatAmount: nonNegativeMoneySchema,
  voidedAt: z.string().datetime().nullable()
});

export const grvFiltersSchema = z.object({
  limit: z.coerce.number().int().min(1).max(500).optional(),
  offset: z.coerce.number().int().min(0).optional(),
  search: z.string().trim().min(1).optional(),
  status: z.enum(["posted", "voided", "all"]).optional(),
  supplierId: z.string().trim().min(1).optional()
});

export type SupplierDto = z.infer<typeof supplierSchema>;
export type CreateSupplierInputDto = z.infer<typeof createSupplierInputSchema>;
export type UpdateSupplierInputDto = z.infer<typeof updateSupplierInputSchema>;
export type GrvLineInputDto = z.infer<typeof grvLineInputSchema>;
export type CreateGrvInputDto = z.infer<typeof createGrvInputSchema>;
export type GrvDto = z.infer<typeof grvSchema>;
export type GrvFiltersDto = z.infer<typeof grvFiltersSchema>;
