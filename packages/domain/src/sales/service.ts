import { VAT_RATE } from "../stock/constants.js";
import { ConflictError, NotFoundError, ValidationError } from "../stock/errors.js";
import { roundCurrency } from "../stock/pricing.js";
import type { StockRepositoryBundle } from "../stock/repositories.js";
import { StockCatalogService } from "../stock/service.js";
import { AccountReportingService, deriveOpeningBalanceExcl } from "../accounts/service.js";
import type { CreditNoteDocument, CreditNoteLine, CreateCreditNoteInput, CreateCustomerInput, CreateSalesOrderInput, Customer, InvoiceDocument, SalesDocumentFilters, SalesLine, SalesLineInput, SalesOrderDocument, UpdateCustomerInput, UpdateSalesOrderInput } from "../stock/types.js";

export class SalesService {
  private readonly stockService: StockCatalogService;
  private readonly accounts: AccountReportingService;
  constructor(private readonly repositories: StockRepositoryBundle) { this.stockService = new StockCatalogService(repositories); this.accounts = new AccountReportingService(repositories); }

  async listCustomers(companyId: string): Promise<Customer[]> { return this.repositories.customers.list(companyId); }
  async getCustomer(companyId: string, customerId: string): Promise<Customer> {
    const customer = await this.repositories.customers.getById(companyId, customerId);
    if (!customer) throw new NotFoundError(`Customer ${customerId} was not found.`);
    return customer;
  }
  async createCustomer(companyId: string, input: CreateCustomerInput): Promise<Customer> {
    await this.ensureCustomerUnique(companyId, input.code, input.name);
    return this.repositories.customers.create(companyId, normalizeCustomerInput(input));
  }
  async updateCustomer(companyId: string, customerId: string, input: UpdateCustomerInput): Promise<Customer> {
    const current = await this.getCustomer(companyId, customerId);
    if (input.code || input.name) await this.ensureCustomerUnique(companyId, input.code ?? current.code, input.name ?? current.name, customerId);
    const normalized = normalizeCustomerInput(input);
    const updated = await this.repositories.customers.update(companyId, customerId, normalized.openingBalance === undefined ? normalized : { ...normalized, openingBalanceExcl: deriveOpeningBalanceExcl(normalized.openingBalance) });
    if (!updated) throw new NotFoundError(`Customer ${customerId} was not found.`);
    if (input.openingBalance !== undefined) {
      await this.accounts.refreshPartyBalance(companyId, "customer", customerId);
      return this.getCustomer(companyId, customerId);
    }
    return updated;
  }

  async listSalesOrders(companyId: string, filters: SalesDocumentFilters): Promise<SalesOrderDocument[]> { return this.repositories.salesOrders.list(companyId, filters); }
  async getSalesOrder(companyId: string, salesOrderId: string): Promise<SalesOrderDocument> {
    const document = await this.repositories.salesOrders.getById(companyId, salesOrderId);
    if (!document) throw new NotFoundError(`Sales Order ${salesOrderId} was not found.`);
    return document;
  }
  async createSalesOrder(companyId: string, input: CreateSalesOrderInput): Promise<SalesOrderDocument> {
    return this.repositories.salesOrders.create(companyId, await this.buildSalesOrder(companyId, input, await this.repositories.salesDocumentNumbers.nextNumber(companyId, "SO")));
  }
  async updateSalesOrder(companyId: string, salesOrderId: string, input: UpdateSalesOrderInput): Promise<SalesOrderDocument> {
    const current = await this.getSalesOrder(companyId, salesOrderId);
    const next = { ...await this.buildSalesOrder(companyId, input, current.salesOrderNumber), id: current.id, createdAt: current.createdAt };
    const updated = await this.repositories.salesOrders.update(companyId, salesOrderId, next);
    if (!updated) throw new NotFoundError(`Sales Order ${salesOrderId} was not found.`);
    return updated;
  }

  async listInvoices(companyId: string, filters: SalesDocumentFilters): Promise<InvoiceDocument[]> { return this.repositories.invoices.list(companyId, filters); }
  async getInvoice(companyId: string, invoiceId: string): Promise<InvoiceDocument> {
    const document = await this.repositories.invoices.getById(companyId, invoiceId);
    if (!document) throw new NotFoundError(`Invoice ${invoiceId} was not found.`);
    return document;
  }

  async listCreditNotes(companyId: string, invoiceId: string): Promise<CreditNoteDocument[]> {
    await this.getInvoice(companyId, invoiceId);
    return this.repositories.creditNotes.listForInvoice(companyId, invoiceId);
  }

  async createCreditNote(companyId: string, invoiceId: string, input: CreateCreditNoteInput): Promise<CreditNoteDocument> {
    const invoice = await this.getInvoice(companyId, invoiceId);
    const existing = await this.repositories.creditNotes.listForInvoice(companyId, invoiceId);
    if (new Set(input.lines.map((line) => line.salesLineId)).size !== input.lines.length) {
      throw new ValidationError("A credit note may only include each invoice line once.");
    }

    const lines = input.lines.map((inputLine): CreditNoteLine => {
      const invoiceLine = invoice.lines.find((line) => line.id === inputLine.salesLineId);
      if (!invoiceLine) throw new ValidationError("A credit note line must belong to the selected invoice.");
      const previouslyCredited = existing
        .flatMap((document) => document.lines)
        .filter((line) => line.sourceSalesLineId === invoiceLine.id)
        .reduce((total, line) => total + line.quantity, 0);
      if (inputLine.quantity > invoiceLine.quantity - previouslyCredited + 0.000001) {
        throw new ValidationError(`${invoiceLine.stockCode} cannot be credited beyond the invoiced quantity.`);
      }
      const ratio = inputLine.quantity / invoiceLine.quantity;
      return {
        ...invoiceLine,
        boxCount: roundCurrency(invoiceLine.boxCount * ratio),
        quantity: roundCurrency(inputLine.quantity),
        restock: inputLine.restock ?? true,
        sourceSalesLineId: invoiceLine.id,
        vatAmount: roundCurrency(invoiceLine.vatAmount * inputLine.quantity),
        weightKg: roundCurrency(invoiceLine.weightKg * ratio)
      };
    });

    const grossExcl = roundCurrency(lines.reduce((total, line) => total + line.quantity * line.unitPriceExcl, 0));
    const invoiceGrossExcl = roundCurrency(invoice.lines.reduce((total, line) => total + line.quantity * line.unitPriceExcl, 0));
    const proportionalDiscount = invoiceGrossExcl === 0 ? 0 : roundCurrency(invoice.discountExcl * grossExcl / invoiceGrossExcl);
    const subtotalExcl = roundCurrency(grossExcl - proportionalDiscount);
    const vatAmount = roundCurrency(subtotalExcl * VAT_RATE);
    const now = new Date().toISOString();
    const document = await this.repositories.creditNotes.create(companyId, {
      companyId,
      createdAt: now,
      creditNoteNumber: await this.repositories.salesDocumentNumbers.nextNumber(companyId, "CN"),
      customerId: invoice.customerId,
      customerName: invoice.customerName,
      invoiceId: invoice.id,
      invoiceNumber: invoice.invoiceNumber,
      issuedAt: input.issuedAt,
      lines,
      note: input.note?.trim() || null,
      subtotalExcl,
      totalIncl: roundCurrency(subtotalExcl + vatAmount),
      vatAmount
    });

    try {
      for (const line of lines.filter((line) => line.restock)) {
        await this.stockService.recordCreditNoteReturn(companyId, line.skuId, {
          occurredAt: input.issuedAt,
          quantity: line.quantity,
          referenceId: document.id,
          referenceNumber: document.creditNoteNumber,
          unitSalePriceExcl: line.unitPriceExcl,
          unitSalePriceIncl: line.unitPriceIncl
        });
      }
      await this.accounts.refreshPartyBalance(companyId, "customer", invoice.customerId);
      return document;
    } catch (error) {
      await this.stockService.reverseInvoiceIssue(companyId, document.id);
      await this.repositories.creditNotes.delete(companyId, document.id);
      throw error;
    }
  }

  async confirmSalesOrder(companyId: string, salesOrderId: string): Promise<InvoiceDocument> {
    const order = await this.getSalesOrder(companyId, salesOrderId);
    const customer = await this.getCustomer(companyId, order.customerId);
    if (customer.status !== "active") throw new ValidationError("Inactive customers cannot be invoiced.");
    await this.ensureStockAvailable(companyId, order.lines);
    const now = new Date().toISOString();
    const invoice = await this.repositories.invoices.create(companyId, {
      ...order,
      createdAt: now,
      invoiceNumber: await this.repositories.salesDocumentNumbers.nextNumber(companyId, "INV"),
      issuedAt: now,
      sourceSalesOrderNumber: order.salesOrderNumber,
      updatedAt: now
    });
    try {
      for (const line of invoice.lines) {
        await this.stockService.recordInvoiceIssue(companyId, line.skuId, {
          note: `Invoice ${invoice.invoiceNumber}`,
          occurredAt: invoice.issuedAt,
          quantity: line.quantity,
          referenceId: invoice.id,
          referenceNumber: invoice.invoiceNumber,
          unitSalePriceExcl: line.unitPriceExcl,
          unitSalePriceIncl: line.unitPriceIncl
        });
      }
      await this.repositories.salesOrders.delete(companyId, order.id);
      await this.accounts.refreshPartyBalance(companyId, "customer", customer.id);
      return invoice;
    } catch (error) {
      await this.stockService.reverseInvoiceIssue(companyId, invoice.id);
      await this.repositories.invoices.delete(companyId, invoice.id);
      throw error;
    }
  }

  private async buildSalesOrder(companyId: string, input: CreateSalesOrderInput, salesOrderNumber: string): Promise<Omit<SalesOrderDocument, "id">> {
    const customer = await this.getCustomer(companyId, input.customerId);
    if (customer.status !== "active") throw new ValidationError("Sales Orders can only use active customers.");
    const lines = await this.buildLines(companyId, customer, input.lines);
    const now = new Date().toISOString();
    return {
      companyId, createdAt: now, customerBillingAddress: customer.billingAddress, customerCode: customer.code,
      customerContactName: customer.contactName, customerDeliveryAddress: customer.deliveryAddress,
      customerEmail: customer.email, customerId: customer.id, customerName: customer.name,
      customerPhone: customer.phone, customerReference: input.customerReference.trim(), customerTerms: customer.terms,
      customerVatNumber: customer.vatNumber, lines, note: input.note?.trim() || null, orderDate: input.orderDate,
      preparedBy: input.preparedBy?.trim() || "System", salesOrderNumber,
      salesRepresentative: input.salesRepresentative?.trim() || "Unassigned", station: "Yabil",
      warehouseCode: "01", ...calculateTotals(lines, input.discountExcl ?? 0), updatedAt: now
    };
  }

  private async buildLines(companyId: string, customer: Customer, inputs: SalesLineInput[]): Promise<SalesLine[]> {
    if (inputs.length === 0 || new Set(inputs.map((line) => line.skuId)).size !== inputs.length) throw new ValidationError("A Sales Order must contain one line per SKU.");
    return Promise.all(inputs.map(async (input) => {
      const sku = await this.stockService.getStockSku(companyId, input.skuId);
      if (sku.status !== "active") throw new ValidationError("Sales Orders can only contain active SKUs.");
      if (input.quantity <= 0) throw new ValidationError("Sales Order quantity must be greater than zero.");
      const unitPriceIncl = roundCurrency(input.unitPriceIncl ?? sku.prices[customer.defaultPriceTier].incl);
      const unitPriceExcl = roundCurrency(unitPriceIncl / (1 + VAT_RATE));
      const boxCount = roundCurrency(input.boxCount ?? input.quantity);
      const weightKg = roundCurrency(input.weightKg ?? 0);
      if (boxCount < 0 || weightKg < 0) throw new ValidationError("Box count and weight cannot be negative.");
      return { boxCount, id: crypto.randomUUID(), quantity: roundCurrency(input.quantity), skuId: sku.id, skuDescription: sku.description, stockCode: sku.stockCode, unitPriceIncl, unitPriceExcl, uom: sku.packaging.baseUom, vatAmount: roundCurrency(unitPriceIncl - unitPriceExcl), weightKg };
    }));
  }

  private async ensureStockAvailable(companyId: string, lines: SalesLine[]): Promise<void> {
    for (const line of lines) {
      const sku = await this.stockService.getStockSku(companyId, line.skuId);
      if (sku.status !== "active") throw new ValidationError("Invoices can only issue active SKUs.");
      if (sku.quantityOnHand < line.quantity) throw new ValidationError(`${sku.stockCode} does not have enough stock to invoice.`);
    }
  }
  private async ensureCustomerUnique(companyId: string, code: string, name: string, excludeCustomerId?: string): Promise<void> {
    if (await this.repositories.customers.isCodeTaken(companyId, code, excludeCustomerId)) throw new ConflictError(`Customer code ${code} is already in use.`);
    if (await this.repositories.customers.isNameTaken(companyId, name, excludeCustomerId)) throw new ConflictError(`Customer name ${name} is already in use.`);
  }
}

function calculateTotals(lines: SalesLine[], discountExcl = 0) {
  const lineSubtotalExcl = roundCurrency(lines.reduce((total, line) => total + line.quantity * line.unitPriceExcl, 0));
  const normalizedDiscount = roundCurrency(discountExcl);
  if (normalizedDiscount > lineSubtotalExcl) throw new ValidationError("Discount cannot exceed the exclusive line subtotal.");
  const subtotalExcl = roundCurrency(lineSubtotalExcl - normalizedDiscount);
  const vatAmount = roundCurrency(subtotalExcl * VAT_RATE);
  return {
    discountExcl: normalizedDiscount,
    subtotalExcl,
    totalBoxes: roundCurrency(lines.reduce((total, line) => total + line.boxCount, 0)),
    totalIncl: roundCurrency(subtotalExcl + vatAmount),
    totalWeightKg: roundCurrency(lines.reduce((total, line) => total + line.weightKg, 0)),
    vatAmount
  };
}
function normalizeCustomerInput<T extends object>(input: T): T {
  return Object.fromEntries(Object.entries(input).map(([key, value]) => [key, typeof value === "string" ? value.trim() || null : value])) as T;
}
