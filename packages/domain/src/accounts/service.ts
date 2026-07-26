import { VAT_RATE } from "../stock/constants.js";
import { NotFoundError, ValidationError } from "../stock/errors.js";
import { roundCurrency } from "../stock/pricing.js";
import type { StockRepositoryBundle } from "../stock/repositories.js";
import type {
  AccountActivity,
  AccountFinancialPeriod,
  AccountFinancialReport,
  AccountFinancialSummary,
  AccountPartyType,
  AccountPayment,
  CreateAccountPaymentInput,
  Customer,
  Supplier
} from "../stock/types.js";

export class AccountReportingService {
  constructor(private readonly repositories: StockRepositoryBundle) {}

  async createPayment(companyId: string, partyType: AccountPartyType, partyId: string, input: CreateAccountPaymentInput, userId: string): Promise<AccountPayment> {
    const party = await this.getParty(companyId, partyType, partyId);
    if (party.status !== "active") throw new ValidationError("Payments can only be recorded for active trading profiles.");
    const payment = await this.repositories.accountPayments.create(companyId, {
      amount: roundCurrency(input.amount), companyId, createdAt: new Date().toISOString(), createdByUserId: userId,
      method: input.method, note: input.note?.trim() || null, occurredAt: input.occurredAt,
      partyCode: party.code, partyId: party.id, partyName: party.name, partyType,
      reference: input.reference.trim(), status: "posted", voidedAt: null, voidedByUserId: null, voidReason: null
    });
    await this.refreshPartyBalance(companyId, partyType, partyId);
    return payment;
  }

  async voidPayment(companyId: string, partyType: AccountPartyType, partyId: string, paymentId: string, reason: string, userId: string): Promise<AccountPayment> {
    const payment = await this.repositories.accountPayments.getById(companyId, paymentId);
    if (!payment || payment.partyId !== partyId || payment.partyType !== partyType) throw new NotFoundError("Payment was not found.");
    if (payment.status === "voided") return payment;
    const updated = await this.repositories.accountPayments.void(companyId, paymentId, {
      voidedAt: new Date().toISOString(), voidedByUserId: userId, voidReason: reason.trim()
    });
    if (!updated) throw new NotFoundError("Payment was not found.");
    await this.refreshPartyBalance(companyId, partyType, partyId);
    return updated;
  }

  async getReport(companyId: string, partyType: AccountPartyType, partyId: string, period: AccountFinancialPeriod = {}): Promise<AccountFinancialReport> {
    const party = await this.getParty(companyId, partyType, partyId);
    const payments = await this.repositories.accountPayments.listForParty(companyId, partyType, partyId);
    const activeDocuments: FinancialDocument[] = partyType === "customer"
      ? await this.repositories.invoices.list(companyId, { customerId: partyId })
      : (await this.repositories.grvs.list(companyId, { supplierId: partyId, status: "all" })).filter((document) => document.status === "posted");
    const activity = buildActivity(party, partyType, activeDocuments, payments);
    return {
      activity,
      lifetime: summarize(party, activeDocuments, payments, {}),
      period: summarize(party, activeDocuments, payments, period)
    };
  }

  async refreshPartyBalance(companyId: string, partyType: AccountPartyType, partyId: string): Promise<void> {
    const party = await this.getParty(companyId, partyType, partyId);
    const report = await this.getReport(companyId, partyType, partyId);
    const input = { outstandingBalance: report.lifetime.outstandingIncl, outstandingBalanceExcl: report.lifetime.outstandingExcl };
    if (partyType === "customer") await this.repositories.customers.update(companyId, partyId, input);
    else await this.repositories.suppliers.update(companyId, partyId, input);
  }

  private async getParty(companyId: string, partyType: AccountPartyType, partyId: string): Promise<Customer | Supplier> {
    const party = partyType === "customer"
      ? await this.repositories.customers.getById(companyId, partyId)
      : await this.repositories.suppliers.getById(companyId, partyId);
    if (!party) throw new NotFoundError(`${partyType === "customer" ? "Customer" : "Supplier"} was not found.`);
    return normalizeParty(party);
  }
}

function normalizeParty<T extends Customer | Supplier>(party: T): T {
  const openingBalance = party.openingBalance ?? 0;
  return { ...party, openingBalance, openingBalanceAt: party.openingBalanceAt ?? "1970-01-01T00:00:00.000Z", openingBalanceExcl: party.openingBalanceExcl ?? deriveOpeningBalanceExcl(openingBalance), outstandingBalance: party.outstandingBalance ?? openingBalance, outstandingBalanceExcl: party.outstandingBalanceExcl ?? deriveOpeningBalanceExcl(openingBalance) };
}

type FinancialDocument = { grvNumber?: string; invoiceNumber?: string; issuedAt?: string; receivedAt?: string; status?: string; subtotalExcl: number; totalIncl: number; vatAmount: number };

function summarize(party: Customer | Supplier, documents: FinancialDocument[], payments: AccountPayment[], period: AccountFinancialPeriod): AccountFinancialSummary {
  const inPeriod = <T extends { occurredAt: string }>(entry: T) => (!period.from || entry.occurredAt >= period.from) && (!period.to || entry.occurredAt <= period.to);
  const documentRows = documents.map((document) => ({ ...document, occurredAt: document.issuedAt ?? document.receivedAt ?? "" })).filter(inPeriod);
  const paymentRows = payments.filter((payment) => payment.status === "posted" && inPeriod(payment));
  const documentTotals = documents.reduce((total, document) => ({ excl: total.excl + document.subtotalExcl, incl: total.incl + document.totalIncl }), { excl: 0, incl: 0 });
  const paymentTotal = payments.filter((payment) => payment.status === "posted").reduce((total, payment) => total + payment.amount, 0);
  return {
    documentCount: documentRows.length,
    documentTotalExcl: roundCurrency(documentRows.reduce((total, document) => total + document.subtotalExcl, 0)),
    documentTotalIncl: roundCurrency(documentRows.reduce((total, document) => total + document.totalIncl, 0)),
    outstandingExcl: roundCurrency(party.openingBalanceExcl + documentTotals.excl - paymentTotal),
    outstandingIncl: roundCurrency(party.openingBalance + documentTotals.incl - paymentTotal),
    paymentCount: paymentRows.length,
    paymentTotal: roundCurrency(paymentRows.reduce((total, payment) => total + payment.amount, 0)),
    periodFrom: period.from ?? null, periodTo: period.to ?? null,
    vatTotal: roundCurrency(documentRows.reduce((total, document) => total + document.vatAmount, 0))
  };
}

function buildActivity(party: Customer | Supplier, partyType: AccountPartyType, documents: FinancialDocument[], payments: AccountPayment[]): AccountActivity[] {
  const opening: AccountActivity = { amountExcl: party.openingBalanceExcl, amountIncl: party.openingBalance, occurredAt: party.openingBalanceAt, reference: "Opening balance", status: "active", type: "opening_balance" };
  const documentActivity: AccountActivity[] = documents.map((document) => ({ amountExcl: document.subtotalExcl, amountIncl: document.totalIncl, occurredAt: document.issuedAt ?? document.receivedAt ?? "", reference: document.invoiceNumber ?? document.grvNumber ?? "Document", status: "active", type: "document" }));
  const paymentActivity: AccountActivity[] = payments.flatMap((payment): AccountActivity[] => {
    const paymentRow: AccountActivity = { amountExcl: -payment.amount, amountIncl: -payment.amount, occurredAt: payment.occurredAt, reference: `${partyType === "customer" ? "Receipt" : "Payout"} ${payment.reference}`, status: payment.status === "voided" ? "voided" : "active", type: "payment" };
    if (payment.status !== "voided" || !payment.voidedAt) return [paymentRow];
    return [paymentRow, { amountExcl: payment.amount, amountIncl: payment.amount, occurredAt: payment.voidedAt, reference: `Voided ${payment.reference}`, status: "voided", type: "payment_void" }];
  });
  return [opening, ...documentActivity, ...paymentActivity].sort((left, right) => right.occurredAt.localeCompare(left.occurredAt));
}

export function deriveOpeningBalanceExcl(incl: number): number { return roundCurrency(incl / (1 + VAT_RATE)); }
