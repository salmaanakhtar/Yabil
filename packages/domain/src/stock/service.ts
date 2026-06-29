import { DEFAULT_SORT } from "./constants.js";
import { ConflictError, NotFoundError, ValidationError } from "./errors.js";
import { buildPriceBookFromInclusivePrices, roundCurrency } from "./pricing.js";
import type { StockRepositoryBundle } from "./repositories.js";
import type {
  CreateDepartmentInput,
  CreateParentItemInput,
  CreateStockSkuInput,
  Department,
  OpeningBalanceInput,
  ParentItem,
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
    const sku = await this.getStockSku(companyId, skuId);

    if (sku.status !== "active") {
      throw new ValidationError("Opening balances can only be recorded for active SKUs.");
    }

    if (input.quantity < 0) {
      throw new ValidationError("Opening balance quantity cannot be negative.");
    }

    this.ensureMoneyIsNonNegative(input.unitCost, "Opening balance unit cost");

    await this.repositories.stockTransactions.createOpeningBalance(companyId, {
      companyId,
      createdAt: new Date().toISOString(),
      note: input.note ?? null,
      occurredAt: input.occurredAt,
      quantity: roundCurrency(input.quantity),
      skuId,
      type: "opening_balance",
      unitCost: roundCurrency(input.unitCost)
    });

    const currentOnHand = await this.calculateCurrentOnHand(companyId, skuId);

    await this.repositories.stockSkus.updateSnapshot(companyId, {
      ...sku,
      baseUnitQuantity: roundCurrency(currentOnHand * sku.packaging.conversionFactor),
      lastCost: roundCurrency(input.unitCost),
      quantityOnHand: roundCurrency(currentOnHand),
      updatedAt: new Date().toISOString()
    });

    const summary = await this.repositories.stockReadModels.buildHistorySummary(companyId, skuId);

    if (!summary) {
      throw new NotFoundError(`History summary for SKU ${skuId} was not found.`);
    }

    return summary;
  }

  async deactivateStockSku(companyId: string, skuId: string): Promise<StockSku> {
    return this.updateStockSku(companyId, skuId, { status: "inactive" });
  }

  async getHistorySummary(companyId: string, skuId: string): Promise<StockHistorySummary> {
    await this.getStockSku(companyId, skuId);

    const summary = await this.repositories.stockReadModels.buildHistorySummary(companyId, skuId);

    if (!summary) {
      throw new NotFoundError(`History summary for SKU ${skuId} was not found.`);
    }

    return summary;
  }

  private async calculateCurrentOnHand(companyId: string, skuId: string): Promise<number> {
    const openingBalances = await this.repositories.stockTransactions.listForSku(companyId, skuId);

    return roundCurrency(
      openingBalances.reduce((total, entry) => total + entry.quantity, 0)
    );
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
