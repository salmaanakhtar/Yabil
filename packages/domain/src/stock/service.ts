import { DEFAULT_SORT } from "./constants.js";
import { ConflictError, NotFoundError, ValidationError } from "./errors.js";
import { buildPriceBookFromInclusivePrices, roundCurrency } from "./pricing.js";
import type { StockRepositoryBundle } from "./repositories.js";
import type {
  CreateDepartmentInput,
  CreateParentItemInput,
  CreateStockSkuInput,
  Department,
  GrvReceiptInput,
  GrvLine,
  InvoiceIssueInput,
  OpeningBalanceInput,
  ParentItem,
  StockTransaction,
  StockTransactionType,
  StockHistorySummary,
  StockMasterFilters,
  StockMasterRow,
  StockSku,
  UpdateParentItemInput,
  UpdateStockSkuInput
} from "./types.js";

export class StockCatalogService {
  constructor(private readonly repositories: StockRepositoryBundle) {}

  async listDepartments(companyId: string): Promise<Department[]> {
    return this.repositories.departments.list(companyId);
  }

  async createDepartment(companyId: string, input: CreateDepartmentInput): Promise<Department> {
    return this.repositories.departments.create(companyId, input);
  }

  async listParentItems(companyId: string): Promise<ParentItem[]> {
    return this.repositories.parentItems.list(companyId);
  }

  async createParentItem(companyId: string, input: CreateParentItemInput): Promise<ParentItem> {
    await this.ensureDepartmentExists(companyId, input.departmentId);
    return this.repositories.parentItems.create(companyId, input);
  }

  async updateParentItem(
    companyId: string,
    parentItemId: string,
    input: UpdateParentItemInput
  ): Promise<ParentItem> {
    if (input.departmentId) {
      await this.ensureDepartmentExists(companyId, input.departmentId);
    }

    const updated = await this.repositories.parentItems.update(companyId, parentItemId, input);

    if (!updated) {
      throw new NotFoundError(`Parent item ${parentItemId} was not found.`);
    }

    return updated;
  }

  async listStockMasterRows(
    companyId: string,
    filters: StockMasterFilters
  ): Promise<StockMasterRow[]> {
    return this.repositories.stockReadModels.buildStockMasterRows(companyId, {
      ...filters,
      sortBy: filters.sortBy ?? DEFAULT_SORT
    });
  }

  async getStockSku(companyId: string, skuId: string): Promise<StockSku> {
    const sku = await this.repositories.stockSkus.getById(companyId, skuId);

    if (!sku) {
      throw new NotFoundError(`Stock SKU ${skuId} was not found.`);
    }

    return sku;
  }

  async createStockSku(companyId: string, input: CreateStockSkuInput): Promise<StockSku> {
    await this.ensureParentItemExists(companyId, input.parentItemId);
    await this.ensureSkuUniqueness(companyId, input.stockCode, input.barcode);
    this.ensureMoneyIsNonNegative(input.lastCost, "Last cost");
    this.ensureConversionFactorIsValid(input.packaging.conversionFactor);

    const prices = buildPriceBookFromInclusivePrices(input.pricesIncl);

    return this.repositories.stockSkus.create(companyId, {
      ...input,
      lastCost: roundCurrency(input.lastCost),
      pricesIncl: {
        p1: prices.p1.incl,
        p2: prices.p2.incl,
        p3: prices.p3.incl,
        p4: prices.p4.incl,
        p5: prices.p5.incl
      }
    });
  }

  async updateStockSku(
    companyId: string,
    skuId: string,
    input: UpdateStockSkuInput
  ): Promise<StockSku> {
    const existing = await this.getStockSku(companyId, skuId);

    if (input.stockCode || input.barcode) {
      await this.ensureSkuUniqueness(
        companyId,
        input.stockCode ?? existing.stockCode,
        input.barcode ?? existing.barcode,
        skuId
      );
    }

    if (input.lastCost !== undefined) {
      this.ensureMoneyIsNonNegative(input.lastCost, "Last cost");
    }

    if (input.parentItemId) {
      await this.ensureParentItemExists(companyId, input.parentItemId);
    }

    if (input.packaging) {
      this.ensureConversionFactorIsValid(input.packaging.conversionFactor);
    }

    const updated = await this.repositories.stockSkus.update(companyId, skuId, input);

    if (!updated) {
      throw new NotFoundError(`Stock SKU ${skuId} was not found.`);
    }

    return updated;
  }

  async recordOpeningBalance(
    companyId: string,
    skuId: string,
    input: OpeningBalanceInput
  ): Promise<StockHistorySummary> {
    if (input.quantity < 0) {
      throw new ValidationError("Opening balance quantity cannot be negative.");
    }

    this.ensureMoneyIsNonNegative(input.unitCost, "Opening balance unit cost");

    return this.recordTransaction(companyId, skuId, {
      note: input.note ?? null,
      occurredAt: input.occurredAt,
      quantity: input.quantity,
      referenceId: null,
      referenceNumber: null,
      type: "opening_balance",
      unitCost: input.unitCost
    });
  }

  async recordGrvReceipt(
    companyId: string,
    skuId: string,
    input: GrvReceiptInput
  ): Promise<StockHistorySummary> {
    this.ensureMoneyIsNonNegative(input.unitCost, "GRV unit cost");

    return this.recordTransaction(companyId, skuId, {
      note: input.note ?? null,
      occurredAt: input.occurredAt,
      quantity: input.quantity,
      referenceId: input.referenceId ?? null,
      referenceNumber: input.referenceNumber ?? null,
      type: "grv_receipt",
      unitCost: input.unitCost
    });
  }

  async recordInvoiceIssue(
    companyId: string,
    skuId: string,
    input: InvoiceIssueInput
  ): Promise<StockHistorySummary> {
    return this.recordTransaction(companyId, skuId, {
      note: input.note ?? null,
      occurredAt: input.occurredAt,
      quantity: input.quantity,
      referenceId: input.referenceId ?? null,
      referenceNumber: input.referenceNumber ?? null,
      type: "invoice_issue",
      unitCost: null,
      unitSalePriceExcl: input.unitSalePriceExcl ?? null,
      unitSalePriceIncl: input.unitSalePriceIncl ?? null
    });
  }

  async recordCreditNoteReturn(
    companyId: string,
    skuId: string,
    input: {
      occurredAt: string;
      quantity: number;
      referenceId: string;
      referenceNumber: string;
      unitSalePriceExcl: number;
      unitSalePriceIncl: number;
    }
  ): Promise<StockHistorySummary> {
    const sku = await this.getStockSku(companyId, skuId);
    return this.recordTransaction(companyId, skuId, {
      note: `Customer return ${input.referenceNumber}`,
      occurredAt: input.occurredAt,
      quantity: input.quantity,
      referenceId: input.referenceId,
      referenceNumber: input.referenceNumber,
      type: "credit_note_return",
      unitCost: sku.lastCost,
      unitSalePriceExcl: input.unitSalePriceExcl,
      unitSalePriceIncl: input.unitSalePriceIncl
    });
  }

  async replaceGrvReceipt(
    companyId: string,
    referenceId: string,
    referenceNumber: string,
    occurredAt: string,
    lines: GrvLine[]
  ): Promise<void> {
    const previous = await this.repositories.stockTransactions.listForReference?.(companyId, referenceId) ?? [];
    const skuIds = new Set([...previous.map((entry) => entry.skuId), ...lines.map((line) => line.skuId)]);

    for (const skuId of skuIds) {
      const existing = await this.repositories.stockTransactions.listForSku(companyId, skuId);
      const nextEntries: StockTransaction[] = [
        ...existing.filter(
          (entry) => this.isActiveTransaction(entry) && entry.referenceId !== referenceId
        ),
        ...lines
          .filter((line) => line.skuId === skuId)
          .map((line) => ({
            companyId,
            createdAt: new Date().toISOString(),
            id: "pending",
            note: `GRV ${referenceNumber}`,
            occurredAt,
            quantity: line.quantity,
            referenceId,
            referenceNumber,
            skuId,
            status: "active" as const,
            type: "grv_receipt" as const,
            unitCost: line.unitCostExcl
          }))
      ];

      if (this.calculateCurrentOnHand(nextEntries) < 0) {
        throw new ValidationError("GRV changes would reduce current on hand below zero.");
      }
    }

    await this.repositories.stockTransactions.reverseForReference?.(companyId, referenceId);

    for (const line of lines) {
      await this.repositories.stockTransactions.create(companyId, {
        companyId,
        createdAt: new Date().toISOString(),
        note: `GRV ${referenceNumber}`,
        occurredAt,
        quantity: roundCurrency(line.quantity),
        referenceId,
        referenceNumber,
        skuId: line.skuId,
        status: "active",
        type: "grv_receipt",
        unitCost: roundCurrency(line.unitCostExcl)
      });
    }

    await Promise.all([...skuIds].map((skuId) => this.refreshStockSnapshot(companyId, skuId)));
  }

  async reverseGrvReceipt(companyId: string, referenceId: string): Promise<void> {
    const previous = await this.repositories.stockTransactions.listForReference?.(companyId, referenceId) ?? [];
    await this.repositories.stockTransactions.reverseForReference?.(companyId, referenceId);
    await Promise.all(
      [...new Set(previous.map((entry) => entry.skuId))].map((skuId) =>
        this.refreshStockSnapshot(companyId, skuId)
      )
    );
  }

  async reverseInvoiceIssue(companyId: string, referenceId: string): Promise<void> {
    const previous = await this.repositories.stockTransactions.listForReference?.(companyId, referenceId) ?? [];
    await this.repositories.stockTransactions.reverseForReference?.(companyId, referenceId);
    await Promise.all(
      [...new Set(previous.map((entry) => entry.skuId))].map((skuId) =>
        this.refreshStockSnapshot(companyId, skuId)
      )
    );
  }

  async deactivateStockSku(companyId: string, skuId: string): Promise<StockSku> {
    return this.updateStockSku(companyId, skuId, { status: "inactive" });
  }

  async getHistorySummary(companyId: string, skuId: string): Promise<StockHistorySummary> {
    await this.getStockSku(companyId, skuId);

    const transactions = await this.repositories.stockTransactions.listForSku(companyId, skuId);
    return this.summarizeTransactions(transactions);
  }

  private async recordTransaction(
    companyId: string,
    skuId: string,
    input: {
      note: string | null;
      occurredAt: string;
      quantity: number;
      referenceId: string | null;
      referenceNumber: string | null;
      type: StockTransactionType;
      unitCost: number | null;
      unitSalePriceExcl?: number | null;
      unitSalePriceIncl?: number | null;
    }
  ): Promise<StockHistorySummary> {
    const sku = await this.getStockSku(companyId, skuId);

    if (sku.status !== "active") {
      throw new ValidationError("Stock movements can only be recorded for active SKUs.");
    }

    if (input.quantity <= 0) {
      throw new ValidationError("Stock movement quantity must be greater than zero.");
    }

    const existingTransactions = await this.repositories.stockTransactions.listForSku(companyId, skuId);
    const projectedCurrentOnHand = this.calculateCurrentOnHand([
      ...existingTransactions,
      {
        companyId,
        createdAt: new Date().toISOString(),
        id: "pending",
        note: input.note,
        occurredAt: input.occurredAt,
        quantity: roundCurrency(input.quantity),
        referenceId: input.referenceId,
        referenceNumber: input.referenceNumber,
        skuId,
        status: "active",
        type: input.type,
        unitCost: input.unitCost !== null ? roundCurrency(input.unitCost) : null,
        unitSalePriceExcl: input.unitSalePriceExcl !== undefined && input.unitSalePriceExcl !== null ? roundCurrency(input.unitSalePriceExcl) : null,
        unitSalePriceIncl: input.unitSalePriceIncl !== undefined && input.unitSalePriceIncl !== null ? roundCurrency(input.unitSalePriceIncl) : null
      }
    ]);

    if (projectedCurrentOnHand < 0) {
      throw new ValidationError("Stock movement would reduce current on hand below zero.");
    }

    await this.repositories.stockTransactions.create(companyId, {
      companyId,
      createdAt: new Date().toISOString(),
      note: input.note,
      occurredAt: input.occurredAt,
      quantity: roundCurrency(input.quantity),
      referenceId: input.referenceId,
      referenceNumber: input.referenceNumber,
      skuId,
      status: "active",
      type: input.type,
      unitCost: input.unitCost !== null ? roundCurrency(input.unitCost) : null,
      unitSalePriceExcl: input.unitSalePriceExcl !== undefined && input.unitSalePriceExcl !== null ? roundCurrency(input.unitSalePriceExcl) : null,
      unitSalePriceIncl: input.unitSalePriceIncl !== undefined && input.unitSalePriceIncl !== null ? roundCurrency(input.unitSalePriceIncl) : null
    });

    const summary = await this.refreshStockSnapshot(companyId, skuId, sku);

    return summary;
  }

  private calculateCurrentOnHand(transactions: StockTransaction[]): number {
    return roundCurrency(
      transactions.filter((transaction) => this.isActiveTransaction(transaction)).reduce((total, transaction) => {
        if (transaction.type === "invoice_issue") {
          return total - transaction.quantity;
        }

        return total + transaction.quantity;
      }, 0)
    );
  }

  private summarizeTransactions(transactions: StockTransaction[]): StockHistorySummary {
    const purchaseDates = transactions
      .filter((transaction) => this.isActiveTransaction(transaction) && transaction.type === "grv_receipt")
      .map((transaction) => transaction.occurredAt)
      .sort();
    const soldDates = transactions
      .filter((transaction) => this.isActiveTransaction(transaction) && transaction.type === "invoice_issue")
      .map((transaction) => transaction.occurredAt)
      .sort();

    return {
      currentOnHand: this.calculateCurrentOnHand(transactions),
      firstPurchasedAt: purchaseDates[0] ?? null,
      firstSoldAt: soldDates[0] ?? null,
      lastPurchasedAt: purchaseDates[purchaseDates.length - 1] ?? null,
      lastSoldAt: soldDates[soldDates.length - 1] ?? null
    };
  }

  private findLatestInboundUnitCost(transactions: StockTransaction[]): number | null {
    const latestInbound = transactions
      .filter(
        (transaction) =>
          this.isActiveTransaction(transaction) &&
          (transaction.type === "opening_balance" || transaction.type === "grv_receipt") &&
          transaction.unitCost !== null
      )
      .sort((left, right) => left.occurredAt.localeCompare(right.occurredAt))
      .at(-1);

    return latestInbound?.unitCost ?? null;
  }

  private findLatestSalePrice(transactions: StockTransaction[]): { excl: number | null; incl: number | null; occurredAt: string | null } {
    const latest = transactions
      .filter((transaction) => this.isActiveTransaction(transaction) && transaction.type === "invoice_issue")
      .sort((left, right) => `${left.occurredAt}-${left.createdAt}`.localeCompare(`${right.occurredAt}-${right.createdAt}`))
      .at(-1);
    return { excl: latest?.unitSalePriceExcl ?? null, incl: latest?.unitSalePriceIncl ?? null, occurredAt: latest?.occurredAt ?? null };
  }

  private async refreshStockSnapshot(
    companyId: string,
    skuId: string,
    knownSku?: StockSku
  ): Promise<StockHistorySummary> {
    const sku = knownSku ?? (await this.getStockSku(companyId, skuId));
    const transactions = await this.repositories.stockTransactions.listForSku(companyId, skuId);
    const summary = this.summarizeTransactions(transactions);
    const latestInboundUnitCost = this.findLatestInboundUnitCost(transactions);
    const latestSalePrice = this.findLatestSalePrice(transactions);

    await this.repositories.stockSkus.updateSnapshot(companyId, {
      ...sku,
      baseUnitQuantity: roundCurrency(summary.currentOnHand * sku.packaging.conversionFactor),
      firstPurchasedAt: summary.firstPurchasedAt,
      firstSoldAt: summary.firstSoldAt,
      lastCost: latestInboundUnitCost ?? sku.lastCost,
      lastPurchasedAt: summary.lastPurchasedAt,
      lastSaleAt: latestSalePrice.occurredAt,
      lastSalePriceExcl: latestSalePrice.excl,
      lastSalePriceIncl: latestSalePrice.incl,
      lastSoldAt: summary.lastSoldAt,
      quantityOnHand: roundCurrency(summary.currentOnHand),
      updatedAt: new Date().toISOString()
    });

    return summary;
  }

  private isActiveTransaction(transaction: StockTransaction): boolean {
    return transaction.status !== "reversed";
  }

  private async ensureParentItemExists(companyId: string, parentItemId: string): Promise<void> {
    const parentItem = await this.repositories.parentItems.getById(companyId, parentItemId);

    if (!parentItem) {
      throw new NotFoundError(`Parent item ${parentItemId} was not found.`);
    }
  }

  private async ensureDepartmentExists(companyId: string, departmentId: string): Promise<void> {
    const department = await this.repositories.departments.getById(companyId, departmentId);

    if (!department) {
      throw new NotFoundError(`Department ${departmentId} was not found.`);
    }
  }

  private async ensureSkuUniqueness(
    companyId: string,
    stockCode: string,
    barcode: string,
    excludeSkuId?: string
  ): Promise<void> {
    if (await this.repositories.stockSkus.isStockCodeTaken(companyId, stockCode, excludeSkuId)) {
      throw new ConflictError(`Stock code ${stockCode} is already in use.`);
    }

    if (await this.repositories.stockSkus.isBarcodeTaken(companyId, barcode, excludeSkuId)) {
      throw new ConflictError(`Barcode ${barcode} is already in use.`);
    }
  }

  private ensureMoneyIsNonNegative(value: number, fieldName: string): void {
    if (value < 0) {
      throw new ValidationError(`${fieldName} cannot be negative.`);
    }
  }

  private ensureConversionFactorIsValid(conversionFactor: number): void {
    if (conversionFactor <= 0) {
      throw new ValidationError("Packaging conversion factor must be greater than zero.");
    }
  }
}
