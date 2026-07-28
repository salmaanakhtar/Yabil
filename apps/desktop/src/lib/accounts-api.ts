import {
  accountFinancialReportSchema,
  accountPaymentSchema,
  createAccountPaymentInputSchema,
  financialPeriodQuerySchema,
  replacePaymentAllocationsInputSchema,
  settlementDocumentBalanceSchema,
  voidAccountPaymentInputSchema,
  type CreateAccountPaymentInputDto
} from "@yabil/contracts";
import { z } from "zod";

import { requestAuthenticatedJson } from "./api-client";

export type AccountParty = "customer" | "supplier";

export async function getFinancialReport(party: AccountParty, partyId: string, period: z.input<typeof financialPeriodQuerySchema> = {}) {
  const parsed = financialPeriodQuerySchema.parse(period);
  const query = new URLSearchParams();
  if (parsed.from) query.set("from", parsed.from);
  if (parsed.to) query.set("to", parsed.to);
  const suffix = query.size ? `?${query.toString()}` : "";
  return requestAuthenticatedJson(`/${party}s/${partyId}/financials${suffix}`, { method: "GET" }, accountFinancialReportSchema);
}

export async function listPayments(party: AccountParty, partyId: string) {
  return requestAuthenticatedJson(`/${party}s/${partyId}/payments`, { method: "GET" }, z.array(accountPaymentSchema));
}

export async function listSettlementDocuments(party: AccountParty, partyId: string) {
  return requestAuthenticatedJson(`/${party}s/${partyId}/settlement-documents`, { method: "GET" }, z.array(settlementDocumentBalanceSchema));
}

export async function createPayment(party: AccountParty, partyId: string, input: CreateAccountPaymentInputDto) {
  return requestAuthenticatedJson(`/${party}s/${partyId}/payments`, { body: JSON.stringify(createAccountPaymentInputSchema.parse(input)), method: "POST" }, accountPaymentSchema);
}

export async function voidPayment(party: AccountParty, partyId: string, paymentId: string, reason: string) {
  return requestAuthenticatedJson(`/${party}s/${partyId}/payments/${paymentId}/void`, { body: JSON.stringify(voidAccountPaymentInputSchema.parse({ reason })), method: "POST" }, accountPaymentSchema);
}

export async function replacePaymentAllocations(party: AccountParty, partyId: string, paymentId: string, allocations: z.input<typeof replacePaymentAllocationsInputSchema>["allocations"]) {
  return requestAuthenticatedJson(`/${party}s/${partyId}/payments/${paymentId}/allocations`, { body: JSON.stringify(replacePaymentAllocationsInputSchema.parse({ allocations })), method: "PUT" }, accountPaymentSchema);
}
