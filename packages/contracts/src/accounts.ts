import { z } from "zod";

const moneySchema = z.number().finite().min(0);
const nullableText = z.string().trim().min(1).nullable();

export const accountPartyTypeSchema = z.enum(["customer", "supplier"]);
export const paymentMethodSchema = z.enum(["bank_transfer", "card", "cash", "cheque", "other"]);
export const paymentStatusSchema = z.enum(["posted", "voided"]);

export const accountPaymentSchema = z.object({
  amount: moneySchema,
  companyId: z.string().trim().min(1),
  createdAt: z.string().datetime(),
  createdByUserId: z.string().trim().min(1),
  id: z.string().trim().min(1),
  method: paymentMethodSchema,
  note: nullableText,
  occurredAt: z.string().datetime(),
  partyCode: z.string().trim().min(1),
  partyId: z.string().trim().min(1),
  partyName: z.string().trim().min(1),
  partyType: accountPartyTypeSchema,
  reference: z.string().trim().min(1),
  status: paymentStatusSchema,
  voidedAt: z.string().datetime().nullable(),
  voidedByUserId: z.string().trim().min(1).nullable(),
  voidReason: nullableText
});

export const createAccountPaymentInputSchema = accountPaymentSchema.pick({
  amount: true,
  method: true,
  occurredAt: true,
  reference: true
}).extend({
  note: nullableText.optional().default(null)
});

export const voidAccountPaymentInputSchema = z.object({
  reason: z.string().trim().min(1)
});

export const financialPeriodQuerySchema = z.object({
  from: z.string().datetime().optional(),
  to: z.string().datetime().optional()
}).refine((value) => !value.from || !value.to || value.from <= value.to, "The period start must be before the period end.");

export const accountFinancialSummarySchema = z.object({
  documentCount: z.number().int().nonnegative(),
  documentTotalExcl: moneySchema,
  documentTotalIncl: moneySchema,
  outstandingExcl: z.number().finite(),
  outstandingIncl: z.number().finite(),
  paymentCount: z.number().int().nonnegative(),
  paymentTotal: moneySchema,
  periodFrom: z.string().datetime().nullable(),
  periodTo: z.string().datetime().nullable(),
  vatTotal: moneySchema
});

export const accountActivitySchema = z.object({
  amountExcl: z.number().finite(),
  amountIncl: z.number().finite(),
  occurredAt: z.string().datetime(),
  reference: z.string().trim().min(1),
  status: z.enum(["active", "voided"]),
  type: z.enum(["document", "opening_balance", "payment", "payment_void"])
});

export const accountFinancialReportSchema = z.object({
  activity: z.array(accountActivitySchema),
  lifetime: accountFinancialSummarySchema,
  period: accountFinancialSummarySchema
});

export type AccountPaymentDto = z.infer<typeof accountPaymentSchema>;
export type CreateAccountPaymentInputDto = z.infer<typeof createAccountPaymentInputSchema>;
export type VoidAccountPaymentInputDto = z.infer<typeof voidAccountPaymentInputSchema>;
