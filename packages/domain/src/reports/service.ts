import { roundCurrency } from "../stock/pricing.js";
import type { StockRepositoryBundle } from "../stock/repositories.js";
import type { AccountFinancialPeriod } from "../stock/types.js";
import { AccountReportingService } from "../accounts/service.js";

export interface OperationalReport {
  periodFrom: string | null; periodTo: string | null;
  purchases: { documentCount: number; totalIncl: number; vatAmount: number };
  sales: { creditNoteTotalIncl: number; invoiceCount: number; netSalesIncl: number; totalIncl: number; vatAmount: number };
  stock: { skuCount: number; unitsOnHand: number; valueAtLastCost: number };
  tradingBalances: { creditorOutstandingIncl: number; debtorOutstandingIncl: number };
}

export class OperationalReportingService {
  private readonly accounts: AccountReportingService;
  constructor(private readonly repositories: StockRepositoryBundle) { this.accounts = new AccountReportingService(repositories); }

  async getReport(companyId: string, period: AccountFinancialPeriod = {}): Promise<OperationalReport> {
    const isInPeriod = (value: string) => (!period.from || value >= period.from) && (!period.to || value <= period.to);
    const [invoices, grvs, customers, suppliers, stockRows] = await Promise.all([
      this.repositories.invoices.list(companyId, {}), this.repositories.grvs.list(companyId, { status: "posted" }),
      this.repositories.customers.list(companyId), this.repositories.suppliers.list(companyId),
      this.repositories.stockReadModels.buildStockMasterRows(companyId, { status: "active" })
    ]);
    const credits = (await Promise.all(customers.map((customer) => this.repositories.creditNotes.listForCustomer(companyId, customer.id)))).flat();
    const invoiceRows = invoices.filter((invoice) => isInPeriod(invoice.issuedAt));
    const grvRows = grvs.filter((grv) => isInPeriod(grv.receivedAt));
    const creditRows = credits.filter((credit) => isInPeriod(credit.issuedAt));
    const [customerReports, supplierReports] = await Promise.all([
      Promise.all(customers.map((customer) => this.accounts.getReport(companyId, "customer", customer.id))),
      Promise.all(suppliers.map((supplier) => this.accounts.getReport(companyId, "supplier", supplier.id)))
    ]);
    const salesTotal = sum(invoiceRows, (document) => document.totalIncl);
    const creditTotal = sum(creditRows, (document) => document.totalIncl);
    return {
      periodFrom: period.from ?? null, periodTo: period.to ?? null,
      purchases: { documentCount: grvRows.length, totalIncl: sum(grvRows, (document) => document.totalIncl), vatAmount: sum(grvRows, (document) => document.vatAmount) },
      sales: { creditNoteTotalIncl: creditTotal, invoiceCount: invoiceRows.length, netSalesIncl: roundCurrency(salesTotal - creditTotal), totalIncl: salesTotal, vatAmount: roundCurrency(sum(invoiceRows, (document) => document.vatAmount) - sum(creditRows, (document) => document.vatAmount)) },
      stock: { skuCount: stockRows.length, unitsOnHand: sum(stockRows, (row) => row.currentOnHand), valueAtLastCost: sum(stockRows, (row) => row.currentOnHand * row.lastCost) },
      tradingBalances: { creditorOutstandingIncl: sum(supplierReports, (report) => report.lifetime.outstandingIncl), debtorOutstandingIncl: sum(customerReports, (report) => report.lifetime.outstandingIncl) }
    };
  }
}

function sum<T>(rows: T[], read: (entry: T) => number): number { return roundCurrency(rows.reduce((total, row) => total + read(row), 0)); }
