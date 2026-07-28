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
  AccountPaymentAllocation,
  CreditNoteDocument,
  CreateAccountPaymentInput,
  Customer,
  SettlementDocumentBalance,
  Supplier
} from "../stock/types.js";

export class AccountReportingService {
  constructor(private readonly repositories: StockRepositoryBundle) {}

  async createPayment(companyId: string, partyType: AccountPartyType, partyId: string, input: CreateAccountPaymentInput, userId: string): Promise<AccountPayment> {
    const party = await this.getParty(companyId, partyType, partyId);
    if (party.status !== "active") throw new ValidationError("Payments can only be recorded for active trading profiles.");
    const allocations = await this.validateAllocations(companyId, partyType, partyId, input.amount, input.allocations ?? []);
    const payment = await this.repositories.accountPayments.create(companyId, {
      allocations, amount: roundCurrency(input.amount), companyId, createdAt: new Date().toISOString(), createdByUserId: userId,
      method: input.method, note: input.note?.trim() || null, occurredAt: input.occurredAt,
      partyCode: party.code, partyId: party.id, partyName: party.name, partyType,
      reference: input.reference.trim(), status: "posted", voidedAt: null, voidedByUserId: null, voidReason: null
    });
    await this.refreshPartyBalance(companyId, partyType, partyId);
    return payment;
  }

  async replacePaymentAllocations(companyId: string, partyType: AccountPartyType, partyId: string, paymentId: string, allocations: AccountPaymentAllocation[]): Promise<AccountPayment> {
    const payment = await this.getPayment(companyId, partyType, partyId, paymentId);
    if (payment.status === "voided") throw new ValidationError("Voided payments cannot be allocated.");
    const validated = await this.validateAllocations(companyId, partyType, partyId, payment.amount, allocations, payment.id);
    const updated = await this.repositories.accountPayments.replaceAllocations(companyId, payment.id, validated);
    if (!updated) throw new NotFoundError("Payment was not found.");
    await this.refreshPartyBalance(companyId, partyType, partyId);
    return updated;
  }

  async voidPayment(companyId: string, partyType: AccountPartyType, partyId: string, paymentId: string, reason: string, userId: string): Promise<AccountPayment> {
    const payment = await this.getPayment(companyId, partyType, partyId, paymentId);
    if (payment.status === "voided") return payment;
    const updated = await this.repositories.accountPayments.void(companyId, paymentId, {
      voidedAt: new Date().toISOString(), voidedByUserId: userId, voidReason: reason.trim()
    });
    if (!updated) throw new NotFoundError("Payment was not found.");
    await this.refreshPartyBalance(companyId, partyType, partyId);
    return updated;
  }

  async getSettlementDocuments(companyId: string, partyType: AccountPartyType, partyId: string): Promise<SettlementDocumentBalance[]> {
    await this.getParty(companyId, partyType, partyId);
    return this.buildSettlementDocuments(companyId, partyType, partyId);
  }

  async getReport(companyId: string, partyType: AccountPartyType, partyId: string, period: AccountFinancialPeriod = {}): Promise<AccountFinancialReport> {
    const party = await this.getParty(companyId, partyType, partyId);
    const payments = await this.repositories.accountPayments.listForParty(companyId, partyType, partyId);
    const documents = await this.getDocuments(companyId, partyType, partyId);
    const credits = partyType === "customer" ? await this.repositories.creditNotes.listForCustomer(companyId, partyId) : [];
    const activity = buildActivity(party, partyType, documents, credits, payments);
    return {
      activity,
      lifetime: summarize(party, documents, credits, payments, {}),
      period: summarize(party, documents, credits, payments, period)
    };
  }

  async refreshPartyBalance(companyId: string, partyType: AccountPartyType, partyId: string): Promise<void> {
    const party = await this.getParty(companyId, partyType, partyId);
    const report = await this.getReport(companyId, partyType, partyId);
    const input = { outstandingBalance: report.lifetime.outstandingIncl, outstandingBalanceExcl: report.lifetime.outstandingExcl };
    if (partyType === "customer") await this.repositories.customers.update(companyId, partyId, input);
    else await this.repositories.suppliers.update(companyId, partyId, input);
  }

  private async validateAllocations(companyId: string, partyType: AccountPartyType, partyId: string, amount: number, allocations: AccountPaymentAllocation[], excludePaymentId?: string): Promise<AccountPaymentAllocation[]> {
    const normalized = allocations.map((allocation) => ({ ...allocation, amount: roundCurrency(allocation.amount) }));
    if (normalized.some((allocation) => allocation.amount <= 0)) throw new ValidationError("Payment allocations must be greater than zero.");
    if (roundCurrency(normalized.reduce((total, allocation) => total + allocation.amount, 0)) > roundCurrency(amount)) {
      throw new ValidationError("Payment allocations cannot exceed the payment amount.");
    }
    const documents = await this.buildSettlementDocuments(companyId, partyType, partyId, excludePaymentId);
    for (const allocation of normalized) {
      const document = documents.find((entry) => entry.documentId === allocation.documentId && entry.documentType === allocation.documentType);
      if (!document || document.documentNumber !== allocation.documentNumber) throw new ValidationError("A payment allocation must reference a document for the same trading profile.");
      if (allocation.amount > document.outstandingAmount + 0.000001) throw new ValidationError(`${document.documentNumber} cannot be allocated beyond its outstanding balance.`);
    }
    return normalized;
  }

  private async buildSettlementDocuments(companyId: string, partyType: AccountPartyType, partyId: string, excludePaymentId?: string): Promise<SettlementDocumentBalance[]> {
    const [documents, payments, credits] = await Promise.all([
      this.getDocuments(companyId, partyType, partyId),
      this.repositories.accountPayments.listForParty(companyId, partyType, partyId),
      partyType === "customer" ? this.repositories.creditNotes.listForCustomer(companyId, partyId) : Promise.resolve([] as CreditNoteDocument[])
    ]);
    return documents.map((document) => {
      const documentType = partyType === "customer" ? "invoice" as const : "grv" as const;
      const documentNumber = partyType === "customer" ? document.invoiceNumber! : document.grvNumber!;
      const creditAmount = partyType === "customer"
        ? credits.filter((credit) => credit.invoiceId === document.id).reduce((total, credit) => total + credit.totalIncl, 0)
        : 0;
      const allocatedAmount = payments
        .filter((payment) => payment.status === "posted" && payment.id !== excludePaymentId)
        .flatMap((payment) => payment.allocations ?? [])
        .filter((allocation) => allocation.documentId === document.id && allocation.documentType === documentType)
        .reduce((total, allocation) => total + allocation.amount, 0);
      return {
        allocatedAmount: roundCurrency(allocatedAmount),
        creditAmount: roundCurrency(creditAmount),
        documentId: document.id,
        documentNumber,
        documentType,
        issuedAt: document.issuedAt ?? document.receivedAt ?? "1970-01-01T00:00:00.000Z",
        outstandingAmount: Math.max(0, roundCurrency(document.totalIncl - creditAmount - allocatedAmount)),
        totalAmount: document.totalIncl
      };
    }).sort((left, right) => right.issuedAt.localeCompare(left.issuedAt));
  }

  private async getDocuments(companyId: string, partyType: AccountPartyType, partyId: string): Promise<FinancialDocument[]> {
    return partyType === "customer"
      ? await this.repositories.invoices.list(companyId, { customerId: partyId })
      : (await this.repositories.grvs.list(companyId, { supplierId: partyId, status: "all" })).filter((document) => document.status === "posted");
  }

  private async getPayment(companyId: string, partyType: AccountPartyType, partyId: string, paymentId: string): Promise<AccountPayment> {
    const payment = await this.repositories.accountPayments.getById(companyId, paymentId);
    if (!payment || payment.partyId !== partyId || payment.partyType !== partyType) throw new NotFoundError("Payment was not found.");
    return { ...payment, allocations: payment.allocations ?? [] };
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

type FinancialDocument = { id: string; grvNumber?: string; invoiceNumber?: string; issuedAt?: string; receivedAt?: string; subtotalExcl: number; totalIncl: number; vatAmount: number };

function summarize(party: Customer | Supplier, documents: FinancialDocument[], credits: CreditNoteDocument[], payments: AccountPayment[], period: AccountFinancialPeriod): AccountFinancialSummary {
  const inPeriod = <T extends { occurredAt: string }>(entry: T) => (!period.from || entry.occurredAt >= period.from) && (!period.to || entry.occurredAt <= period.to);
  const documentRows = documents.map((document) => ({ ...document, occurredAt: document.issuedAt ?? document.receivedAt ?? "" })).filter(inPeriod);
  const creditRows = credits.map((credit) => ({ ...credit, occurredAt: credit.issuedAt })).filter(inPeriod);
  const paymentRows = payments.filter((payment) => payment.status === "posted" && inPeriod(payment));
  const lifetimeDocuments = documents.reduce((total, document) => ({ excl: total.excl + document.subtotalExcl, incl: total.incl + document.totalIncl }), { excl: 0, incl: 0 });
  const lifetimeCredits = credits.reduce((total, credit) => ({ excl: total.excl + credit.subtotalExcl, incl: total.incl + credit.totalIncl }), { excl: 0, incl: 0 });
  const paymentTotal = payments.filter((payment) => payment.status === "posted").reduce((total, payment) => total + payment.amount, 0);
  return {
    documentCount: documentRows.length,
    documentTotalExcl: roundCurrency(documentRows.reduce((total, document) => total + document.subtotalExcl, 0) - creditRows.reduce((total, credit) => total + credit.subtotalExcl, 0)),
    documentTotalIncl: roundCurrency(documentRows.reduce((total, document) => total + document.totalIncl, 0) - creditRows.reduce((total, credit) => total + credit.totalIncl, 0)),
    outstandingExcl: roundCurrency(party.openingBalanceExcl + lifetimeDocuments.excl - lifetimeCredits.excl - paymentTotal),
    outstandingIncl: roundCurrency(party.openingBalance + lifetimeDocuments.incl - lifetimeCredits.incl - paymentTotal),
    paymentCount: paymentRows.length,
    paymentTotal: roundCurrency(paymentRows.reduce((total, payment) => total + payment.amount, 0)),
    periodFrom: period.from ?? null, periodTo: period.to ?? null,
    vatTotal: roundCurrency(documentRows.reduce((total, document) => total + document.vatAmount, 0) - creditRows.reduce((total, credit) => total + credit.vatAmount, 0))
  };
}

function buildActivity(party: Customer | Supplier, partyType: AccountPartyType, documents: FinancialDocument[], credits: CreditNoteDocument[], payments: AccountPayment[]): AccountActivity[] {
  const opening: AccountActivity = { amountExcl: party.openingBalanceExcl, amountIncl: party.openingBalance, occurredAt: party.openingBalanceAt, reference: "Opening balance", status: "active", type: "opening_balance" };
  const documentActivity: AccountActivity[] = documents.map((document) => ({ amountExcl: document.subtotalExcl, amountIncl: document.totalIncl, occurredAt: document.issuedAt ?? document.receivedAt ?? "", reference: document.invoiceNumber ?? document.grvNumber ?? "Document", status: "active", type: "document" }));
  const creditActivity: AccountActivity[] = credits.map((credit) => ({ amountExcl: -credit.subtotalExcl, amountIncl: -credit.totalIncl, occurredAt: credit.issuedAt, reference: `Credit note ${credit.creditNoteNumber}`, status: "active", type: "credit_note" }));
  const paymentActivity: AccountActivity[] = payments.flatMap((payment): AccountActivity[] => {
    const paymentRow: AccountActivity = { amountExcl: -roundCurrency(payment.amount / (1 + VAT_RATE)), amountIncl: -payment.amount, occurredAt: payment.occurredAt, reference: `${partyType === "customer" ? "Receipt" : "Payout"} ${payment.reference}`, status: payment.status === "voided" ? "voided" : "active", type: "payment" };
    if (payment.status !== "voided" || !payment.voidedAt) return [paymentRow];
    return [paymentRow, { amountExcl: -paymentRow.amountExcl, amountIncl: payment.amount, occurredAt: payment.voidedAt, reference: `Voided ${payment.reference}`, status: "voided", type: "payment_void" }];
  });
  return [opening, ...documentActivity, ...creditActivity, ...paymentActivity].sort((left, right) => right.occurredAt.localeCompare(left.occurredAt));
}

export function deriveOpeningBalanceExcl(incl: number): number { return roundCurrency(incl / (1 + VAT_RATE)); }
