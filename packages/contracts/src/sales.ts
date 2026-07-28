import { z } from "zod";

const priceTierSchema = z.enum(["p1", "p2", "p3", "p4", "p5"]);
const moneySchema = z.number().finite().min(0);
const balanceSchema = z.number().finite();
const quantitySchema = z.number().finite().gt(0);
const nullableText = z.string().trim().min(1).nullable();

export const customerSchema = z.object({
  billingAddress: nullableText,
  code: z.string().trim().min(1),
  companyId: z.string().trim().min(1),
  contactName: nullableText,
  createdAt: z.string().datetime(),
  defaultPriceTier: priceTierSchema,
  deliveryAddress: nullableText,
  email: nullableText,
  id: z.string().trim().min(1),
  name: z.string().trim().min(1),
  note: nullableText.optional().default(null),
  openingBalance: moneySchema,
  openingBalanceAt: z.string().datetime().optional().default("1970-01-01T00:00:00.000Z"),
  openingBalanceExcl: moneySchema.optional().default(0),
  outstandingBalance: balanceSchema,
  outstandingBalanceExcl: balanceSchema.optional().default(0),
  phone: nullableText,
  physicalAddress: nullableText.optional().default(null),
  remittanceAddress: nullableText.optional().default(null),
  status: z.enum(["active", "inactive"]),
  terms: nullableText.optional().default(null),
  tradingName: nullableText.optional().default(null),
  updatedAt: z.string().datetime(),
  vatNumber: nullableText
});

export const createCustomerInputSchema = customerSchema.pick({
  billingAddress: true, code: true, contactName: true, defaultPriceTier: true, deliveryAddress: true,
  email: true, name: true, note: true, openingBalance: true, openingBalanceAt: true, phone: true, physicalAddress: true,
  remittanceAddress: true, terms: true, tradingName: true, vatNumber: true
}).extend({
  openingBalanceAt: z.string().datetime().optional().default(() => new Date().toISOString()),
  physicalAddress: nullableText.optional().default(null), remittanceAddress: nullableText.optional().default(null),
  terms: nullableText.optional().default(null), tradingName: nullableText.optional().default(null)
});
export const updateCustomerInputSchema = createCustomerInputSchema.partial().extend({
  status: z.enum(["active", "inactive"]).optional()
}).refine((input) => Object.keys(input).length > 0, "At least one customer field is required.");

const salesLineInputObjectSchema = z.object({
  boxCount: z.number().finite().min(0).optional(),
  quantity: quantitySchema,
  skuId: z.string().trim().min(1),
  unitPriceIncl: moneySchema.optional(),
  weightKg: z.number().finite().min(0).optional()
});
export const salesLineInputSchema = salesLineInputObjectSchema;
export const createSalesOrderInputSchema = z.object({
  customerId: z.string().trim().min(1),
  customerReference: z.string().trim().min(1),
  discountExcl: moneySchema.optional().default(0),
  note: z.string().trim().min(1).nullable().optional(),
  orderDate: z.string().datetime(),
  lines: z.array(salesLineInputSchema).min(1),
  preparedBy: z.string().trim().min(1).optional().default("System"),
  salesRepresentative: z.string().trim().min(1).optional().default("Unassigned")
});

export const salesLineSchema = salesLineInputObjectSchema.extend({
  // Older Sales Orders did not retain operational print fields. Defaults keep
  // existing records readable while new records always persist their values.
  boxCount: z.number().finite().min(0).optional().default(0),
  id: z.string().trim().min(1),
  skuDescription: z.string().trim().min(1),
  stockCode: z.string().trim().min(1),
  unitPriceExcl: moneySchema,
  unitPriceIncl: moneySchema,
  uom: z.string().trim().min(1).optional().default("unit"),
  vatAmount: moneySchema,
  weightKg: z.number().finite().min(0).optional().default(0)
});

const documentFields = {
  companyId: z.string().trim().min(1),
  createdAt: z.string().datetime(),
  customerBillingAddress: nullableText,
  customerCode: z.string().trim().min(1),
  customerContactName: nullableText.optional().default(null),
  customerDeliveryAddress: nullableText,
  customerEmail: nullableText.optional().default(null),
  customerId: z.string().trim().min(1),
  customerName: z.string().trim().min(1),
  customerPhone: nullableText.optional().default(null),
  customerReference: z.string().trim().min(1),
  customerTerms: nullableText.optional().default(null),
  customerVatNumber: nullableText,
  discountExcl: moneySchema.optional().default(0),
  lines: z.array(salesLineSchema),
  note: z.string().trim().min(1).nullable(),
  orderDate: z.string().datetime(),
  preparedBy: z.string().trim().min(1).optional().default("System"),
  salesRepresentative: z.string().trim().min(1).optional().default("Unassigned"),
  station: z.string().trim().min(1).optional().default("Yabil"),
  subtotalExcl: moneySchema,
  totalBoxes: z.number().finite().min(0).optional().default(0),
  totalIncl: moneySchema,
  totalWeightKg: z.number().finite().min(0).optional().default(0),
  updatedAt: z.string().datetime(),
  vatAmount: moneySchema,
  warehouseCode: z.string().trim().min(1).optional().default("01")
};

export const salesOrderSchema = z.object({
  ...documentFields,
  id: z.string().trim().min(1),
  salesOrderNumber: z.string().trim().min(1)
});
export const invoiceSchema = z.object({
  ...documentFields,
  id: z.string().trim().min(1),
  invoiceNumber: z.string().trim().min(1),
  issuedAt: z.string().datetime(),
  sourceSalesOrderNumber: z.string().trim().min(1)
});
export const creditNoteLineInputSchema = z.object({
  quantity: quantitySchema,
  restock: z.boolean().optional().default(true),
  salesLineId: z.string().trim().min(1)
});
export const createCreditNoteInputSchema = z.object({
  issuedAt: z.string().datetime(),
  lines: z.array(creditNoteLineInputSchema).min(1),
  note: z.string().trim().min(1).nullable().optional().default(null)
});
export const creditNoteLineSchema = salesLineSchema.extend({ restock: z.boolean(), sourceSalesLineId: z.string().trim().min(1) });
export const creditNoteSchema = z.object({
  companyId: z.string().trim().min(1),
  createdAt: z.string().datetime(),
  creditNoteNumber: z.string().trim().min(1),
  customerId: z.string().trim().min(1),
  customerName: z.string().trim().min(1),
  id: z.string().trim().min(1),
  invoiceId: z.string().trim().min(1),
  invoiceNumber: z.string().trim().min(1),
  issuedAt: z.string().datetime(),
  lines: z.array(creditNoteLineSchema),
  note: z.string().trim().min(1).nullable(),
  subtotalExcl: moneySchema,
  totalIncl: moneySchema,
  vatAmount: moneySchema
});

export const salesOrderFiltersSchema = z.object({
  customerId: z.string().trim().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(500).optional(),
  offset: z.coerce.number().int().min(0).optional(),
  search: z.string().trim().min(1).optional()
});
export const invoiceFiltersSchema = salesOrderFiltersSchema;

export type CustomerDto = z.infer<typeof customerSchema>;
export type CreateCustomerInputDto = z.infer<typeof createCustomerInputSchema>;
export type UpdateCustomerInputDto = z.infer<typeof updateCustomerInputSchema>;
export type SalesLineInputDto = z.infer<typeof salesLineInputSchema>;
export type CreateSalesOrderInputDto = z.infer<typeof createSalesOrderInputSchema>;
export type SalesOrderDto = z.infer<typeof salesOrderSchema>;
export type InvoiceDto = z.infer<typeof invoiceSchema>;
export type CreateCreditNoteInputDto = z.infer<typeof createCreditNoteInputSchema>;
export type CreditNoteDto = z.infer<typeof creditNoteSchema>;
export type SalesOrderFiltersDto = z.infer<typeof salesOrderFiltersSchema>;
export type InvoiceFiltersDto = z.infer<typeof invoiceFiltersSchema>;
