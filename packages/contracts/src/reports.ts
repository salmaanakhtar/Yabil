import { z } from "zod";

const moneySchema = z.number().finite();

export const operationalReportQuerySchema = z.object({
  from: z.string().datetime().optional(),
  to: z.string().datetime().optional()
}).refine((value) => !value.from || !value.to || value.from <= value.to, "The report start must be before its end.");

export const operationalReportSchema = z.object({
  periodFrom: z.string().datetime().nullable(),
  periodTo: z.string().datetime().nullable(),
  purchases: z.object({ documentCount: z.number().int().nonnegative(), totalIncl: moneySchema, vatAmount: moneySchema }),
  sales: z.object({ creditNoteTotalIncl: moneySchema, invoiceCount: z.number().int().nonnegative(), netSalesIncl: moneySchema, totalIncl: moneySchema, vatAmount: moneySchema }),
  stock: z.object({ skuCount: z.number().int().nonnegative(), unitsOnHand: moneySchema, valueAtLastCost: moneySchema }),
  tradingBalances: z.object({ creditorOutstandingIncl: moneySchema, debtorOutstandingIncl: moneySchema })
});

export type OperationalReportDto = z.infer<typeof operationalReportSchema>;
