import { VAT_RATE } from "../stock/constants.js";
import { ConflictError, NotFoundError, ValidationError } from "../stock/errors.js";
import { buildPriceBookFromInclusivePrices, roundCurrency } from "../stock/pricing.js";
import type { StockRepositoryBundle } from "../stock/repositories.js";
import { StockCatalogService } from "../stock/service.js";
import { AccountReportingService, deriveOpeningBalanceExcl } from "../accounts/service.js";
import type {
  CreateGrvInput,
  CreateSupplierInput,
  GrvDocument,
  GrvFilters,
  GrvLine,
  GrvLineInput,
  Supplier,
  UpdateGrvInput,
  UpdateSupplierInput
} from "../stock/types.js";

export class GrvService {
  private readonly stockService: StockCatalogService;
  private readonly accounts: AccountReportingService;

  constructor(private readonly repositories: StockRepositoryBundle) {
    this.stockService = new StockCatalogService(repositories);
    this.accounts = new AccountReportingService(repositories);
  }

  async listSuppliers(companyId: string): Promise<Supplier[]> {
    return this.repositories.suppliers.list(companyId);
  }

  async createSupplier(companyId: string, input: CreateSupplierInput): Promise<Supplier> {
    await this.ensureSupplierCodeAvailable(companyId, input.code);
    return this.repositories.suppliers.create(companyId, input);
  }

  async updateSupplier(
    companyId: string,
    supplierId: string,
    input: UpdateSupplierInput
  ): Promise<Supplier> {
    const existing = await this.getSupplier(companyId, supplierId);
    if (input.code && input.code !== existing.code) {
      await this.ensureSupplierCodeAvailable(companyId, input.code, supplierId);
    }
    const updated = await this.repositories.suppliers.update(companyId, supplierId, input.openingBalance === undefined ? input : { ...input, openingBalanceExcl: deriveOpeningBalanceExcl(input.openingBalance) });
    if (!updated) throw new NotFoundError(`Supplier ${supplierId} was not found.`);
    if (input.openingBalance !== undefined) {
      await this.accounts.refreshPartyBalance(companyId, "supplier", supplierId);
      return this.getSupplier(companyId, supplierId);
    }
    return updated;
  }

  async listGrvs(companyId: string, filters: GrvFilters): Promise<GrvDocument[]> {
    return this.repositories.grvs.list(companyId, filters);
  }

  async getGrv(companyId: string, grvId: string): Promise<GrvDocument> {
    const grv = await this.repositories.grvs.getById(companyId, grvId);
    if (!grv) throw new NotFoundError(`GRV ${grvId} was not found.`);
    return grv;
  }

  async createGrv(companyId: string, input: CreateGrvInput): Promise<GrvDocument> {
    const supplier = await this.getSupplier(companyId, input.supplierId);
    const lines = await this.buildLines(companyId, input.lines);
    const now = new Date().toISOString();
    const document = await this.repositories.grvs.create(companyId, {
      companyId,
      createdAt: now,
      grvNumber: await this.repositories.grvs.nextNumber(companyId),
      lines,
      note: input.note?.trim() || null,
      receivedAt: input.receivedAt,
      status: "posted",
      ...calculateTotals(lines),
      supplierId: supplier.id,
      supplierName: supplier.name,
      supplierReference: input.supplierReference.trim(),
      updatedAt: now,
      voidedAt: null
    });

    await this.stockService.replaceGrvReceipt(
      companyId,
      document.id,
      document.grvNumber,
      document.receivedAt,
      document.lines
    );
    await this.syncSkuPrices(companyId, document.lines.map((line) => line.skuId));
    await this.accounts.refreshPartyBalance(companyId, "supplier", supplier.id);
    return document;
  }

  async updateGrv(companyId: string, grvId: string, input: UpdateGrvInput): Promise<GrvDocument> {
    const current = await this.getGrv(companyId, grvId);
    if (current.status === "voided") throw new ValidationError("Voided GRVs cannot be edited.");

    const supplier = await this.getSupplier(companyId, input.supplierId);
    const lines = await this.buildLines(companyId, input.lines);
    const next: GrvDocument = {
      ...current,
      lines,
      note: input.note?.trim() || null,
      receivedAt: input.receivedAt,
      ...calculateTotals(lines),
      supplierId: supplier.id,
      supplierName: supplier.name,
      supplierReference: input.supplierReference.trim(),
      updatedAt: new Date().toISOString()
    };

    await this.stockService.replaceGrvReceipt(
      companyId,
      next.id,
      next.grvNumber,
      next.receivedAt,
      next.lines
    );
    const updated = await this.repositories.grvs.update(companyId, grvId, next);
    if (!updated) throw new NotFoundError(`GRV ${grvId} was not found.`);
    await this.syncSkuPrices(companyId, [...current.lines, ...next.lines].map((line) => line.skuId));
    await this.accounts.refreshPartyBalance(companyId, "supplier", current.supplierId);
    if (current.supplierId !== updated.supplierId) await this.accounts.refreshPartyBalance(companyId, "supplier", updated.supplierId);
    return updated;
  }

  async voidGrv(companyId: string, grvId: string): Promise<GrvDocument> {
    const current = await this.getGrv(companyId, grvId);
    if (current.status === "voided") return current;

    await this.stockService.reverseGrvReceipt(companyId, current.id);
    const next: GrvDocument = {
      ...current,
      status: "voided",
      updatedAt: new Date().toISOString(),
      voidedAt: new Date().toISOString()
    };
    const updated = await this.repositories.grvs.update(companyId, grvId, next);
    if (!updated) throw new NotFoundError(`GRV ${grvId} was not found.`);
    await this.syncSkuPrices(companyId, current.lines.map((line) => line.skuId));
    await this.accounts.refreshPartyBalance(companyId, "supplier", current.supplierId);
    return updated;
  }

  private async buildLines(companyId: string, inputs: GrvLineInput[]): Promise<GrvLine[]> {
    if (inputs.length === 0) throw new ValidationError("A GRV must contain at least one line.");
    if (new Set(inputs.map((line) => line.skuId)).size !== inputs.length) {
      throw new ValidationError("A SKU may only appear once on a GRV.");
    }

    return Promise.all(inputs.map(async (input) => this.buildLine(companyId, input)));
  }

  private async buildLine(companyId: string, input: GrvLineInput): Promise<GrvLine> {
    if (input.quantity <= 0) throw new ValidationError("GRV quantity must be greater than zero.");
    if (input.unitCostExcl === undefined && input.unitCostIncl === undefined) {
      throw new ValidationError("Enter a received unit cost excluding or including VAT.");
    }

    const sku = await this.stockService.getStockSku(companyId, input.skuId);
    if (sku.status !== "active") throw new ValidationError("GRVs can only receive active SKUs.");
    const unitCostExcl = roundCurrency(
      input.unitCostExcl ?? (input.unitCostIncl as number) / (1 + VAT_RATE)
    );
    if (unitCostExcl < 0) throw new ValidationError("Received unit cost cannot be negative.");
    const unitCostIncl = roundCurrency(unitCostExcl * (1 + VAT_RATE));
    const priceUpdatesIncl = input.priceUpdatesIncl ?? {};

    Object.values(priceUpdatesIncl).forEach((price) => {
      if (price === undefined || price < 0) throw new ValidationError("Selling prices cannot be negative.");
    });

    return {
      id: crypto.randomUUID(),
      priceUpdatesIncl,
      quantity: roundCurrency(input.quantity),
      skuDescription: sku.description,
      skuId: sku.id,
      stockCode: sku.stockCode,
      unitCostExcl,
      unitCostIncl,
      vatAmount: roundCurrency(unitCostIncl - unitCostExcl)
    };
  }

  private async syncSkuPrices(companyId: string, skuIds: string[]): Promise<void> {
    const documents = await this.repositories.grvs.list(companyId, { status: "posted" });
    for (const skuId of new Set(skuIds)) {
      const sku = await this.stockService.getStockSku(companyId, skuId);
      // Older SKUs predate priceBaseline. Capture their current valid prices before
      // applying the first GRV event so a later edit or void can restore them.
      const priceBaseline = sku.priceBaseline ?? sku.prices;
      const inclusive = {
        p1: priceBaseline.p1.incl,
        p2: priceBaseline.p2.incl,
        p3: priceBaseline.p3.incl,
        p4: priceBaseline.p4.incl,
        p5: priceBaseline.p5.incl
      };
      const priceEvents = documents
        .flatMap((document) =>
          document.lines
            .filter((line) => line.skuId === skuId)
            .map((line) => ({ document, line }))
        )
        .sort((left, right) =>
          `${left.document.receivedAt}-${left.document.updatedAt}`.localeCompare(
            `${right.document.receivedAt}-${right.document.updatedAt}`
          )
        );
      for (const { line } of priceEvents) {
        Object.assign(inclusive, line.priceUpdatesIncl);
      }
      const nextPrices = buildPriceBookFromInclusivePrices(inclusive);
      await this.repositories.stockSkus.updateSnapshot(companyId, {
        ...sku,
        priceBaseline,
        prices: nextPrices,
        updatedAt: new Date().toISOString()
      });
    }
  }

  private async getSupplier(companyId: string, supplierId: string): Promise<Supplier> {
    const supplier = await this.repositories.suppliers.getById(companyId, supplierId);
    if (!supplier) throw new NotFoundError(`Supplier ${supplierId} was not found.`);
    return supplier;
  }

  private async ensureSupplierCodeAvailable(
    companyId: string,
    code: string,
    excludeSupplierId?: string
  ): Promise<void> {
    if (await this.repositories.suppliers.isCodeTaken(companyId, code, excludeSupplierId)) {
      throw new ConflictError(`Supplier code ${code} is already in use.`);
    }
  }
}

function calculateTotals(lines: GrvLine[]): Pick<GrvDocument, "subtotalExcl" | "totalIncl" | "vatAmount"> {
  const subtotalExcl = roundCurrency(lines.reduce((total, line) => total + line.quantity * line.unitCostExcl, 0));
  const totalIncl = roundCurrency(lines.reduce((total, line) => total + line.quantity * line.unitCostIncl, 0));
  return { subtotalExcl, totalIncl, vatAmount: roundCurrency(totalIncl - subtotalExcl) };
}
