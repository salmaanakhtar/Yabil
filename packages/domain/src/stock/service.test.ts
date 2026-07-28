import { describe, expect, it } from "vitest";

import { StockCatalogService } from "./service.js";
import type { StockRepositoryBundle } from "./repositories.js";
import type {
  CreateDepartmentInput,
  CreateParentItemInput,
  CreateStockSkuInput,
  Department,
  StockTransaction,
  ParentItem,
  StockHistorySummary,
  StockMasterFilters,
  StockMasterRow,
  StockSku,
  UpdateParentItemInput,
  UpdateStockSkuInput
} from "./types.js";

function createInMemoryBundle(): StockRepositoryBundle {
  const departments = new Map<string, Department[]>();
  const parentItems = new Map<string, ParentItem[]>();
  const skus = new Map<string, StockSku[]>();
  const transactions = new Map<string, StockTransaction[]>();

  const getBucket = <T>(store: Map<string, T[]>, companyId: string): T[] => {
    const existing = store.get(companyId);

    if (existing) {
      return existing;
    }

    const next: T[] = [];
    store.set(companyId, next);
    return next;
  };

  return {
    departments: {
      async create(companyId: string, input: CreateDepartmentInput) {
        const now = new Date().toISOString();
        const department: Department = {
          code: input.code,
          companyId,
          createdAt: now,
          id: crypto.randomUUID(),
          name: input.name,
          status: "active",
          updatedAt: now
        };

        getBucket(departments, companyId).push(department);
        return department;
      },
      async getById(companyId: string, departmentId: string) {
        return getBucket(departments, companyId).find((item) => item.id === departmentId) ?? null;
      },
      async list(companyId: string) {
        return [...getBucket(departments, companyId)];
      }
    },
    parentItems: {
      async create(companyId: string, input: CreateParentItemInput) {
        const now = new Date().toISOString();
        const parentItem: ParentItem = {
          companyId,
          createdAt: now,
          departmentId: input.departmentId,
          id: crypto.randomUUID(),
          itemName: input.itemName,
          status: "active",
          updatedAt: now
        };

        getBucket(parentItems, companyId).push(parentItem);
        return parentItem;
      },
      async getById(companyId: string, parentItemId: string) {
        return getBucket(parentItems, companyId).find((item) => item.id === parentItemId) ?? null;
      },
      async list(companyId: string) {
        return [...getBucket(parentItems, companyId)];
      },
      async update(companyId: string, parentItemId: string, input: UpdateParentItemInput) {
        const bucket = getBucket(parentItems, companyId);
        const index = bucket.findIndex((item) => item.id === parentItemId);

        if (index < 0) {
          return null;
        }

        const current = bucket[index];

        if (!current) {
          return null;
        }

        const next: ParentItem = {
          ...current,
          ...input,
          updatedAt: new Date().toISOString()
        };

        bucket[index] = next;
        return next;
      }
    },
    stockReadModels: {
      async buildHistorySummary(companyId: string, skuId: string): Promise<StockHistorySummary | null> {
        const sku = getBucket(skus, companyId).find((item) => item.id === skuId);

        if (!sku) {
          return null;
        }

        return {
          currentOnHand: sku.quantityOnHand,
          firstPurchasedAt: sku.firstPurchasedAt,
          firstSoldAt: sku.firstSoldAt,
          lastPurchasedAt: sku.lastPurchasedAt,
          lastSoldAt: sku.lastSoldAt
        };
      },
      async buildStockMasterRows(
        companyId: string,
        filters: StockMasterFilters
      ): Promise<StockMasterRow[]> {
        const departmentBucket = getBucket(departments, companyId);
        const parentBucket = getBucket(parentItems, companyId);
        const skuBucket = getBucket(skus, companyId);

        return skuBucket
          .filter((sku) => {
            if (filters.status && filters.status !== "all" && sku.status !== filters.status) {
              return false;
            }

            if (
              filters.search &&
              ![sku.stockCode, sku.barcode, sku.description].some((value) =>
                value.toLowerCase().includes(filters.search!.toLowerCase())
              )
            ) {
              return false;
            }

            const parentItem = parentBucket.find((item) => item.id === sku.parentItemId);

            if (filters.departmentId && parentItem?.departmentId !== filters.departmentId) {
              return false;
            }

            return true;
          })
          .map((sku) => {
            const parentItem = parentBucket.find((item) => item.id === sku.parentItemId);
            const department = departmentBucket.find(
              (item) => item.id === parentItem?.departmentId
            );

            return {
              barcode: sku.barcode,
              currentOnHand: sku.quantityOnHand,
              departmentId: parentItem?.departmentId ?? "",
              departmentName: department?.name ?? "",
              description: sku.description,
              itemName: parentItem?.itemName ?? "",
              lastCost: sku.lastCost,
              parentItemId: sku.parentItemId,
              prices: sku.prices,
              skuId: sku.id,
              status: sku.status,
              stockCode: sku.stockCode,
              supplierReference: sku.supplierReference
            };
          });
      }
    },
    stockSkus: {
      async create(companyId: string, input: CreateStockSkuInput) {
        const now = new Date().toISOString();
        const sku: StockSku = {
          barcode: input.barcode,
          companyId,
          createdAt: now,
          description: input.description,
          firstPurchasedAt: null,
          firstSoldAt: null,
          id: crypto.randomUUID(),
          lastCost: input.lastCost,
          lastPurchasedAt: null,
          lastSoldAt: null,
          packaging: input.packaging,
          parentItemId: input.parentItemId,
          prices: {
            p1: { excl: 8.7, incl: input.pricesIncl.p1 },
            p2: { excl: 9.57, incl: input.pricesIncl.p2 },
            p3: { excl: 10.43, incl: input.pricesIncl.p3 },
            p4: { excl: 11.3, incl: input.pricesIncl.p4 },
            p5: { excl: 12.17, incl: input.pricesIncl.p5 }
          },
          baseUnitQuantity: 0,
          quantityOnHand: 0,
          status: "active",
          stockCode: input.stockCode,
          supplierId: input.supplierId ?? null,
          supplierReference: input.supplierReference ?? null,
          updatedAt: now,
          variantAttributes: input.variantAttributes
        };

        getBucket(skus, companyId).push(sku);
        return sku;
      },
      async getById(companyId: string, skuId: string) {
        return getBucket(skus, companyId).find((item) => item.id === skuId) ?? null;
      },
      async isBarcodeTaken(companyId: string, barcode: string, excludeSkuId?: string) {
        return getBucket(skus, companyId).some(
          (item) => item.barcode === barcode && item.id !== excludeSkuId
        );
      },
      async isStockCodeTaken(companyId: string, stockCode: string, excludeSkuId?: string) {
        return getBucket(skus, companyId).some(
          (item) => item.stockCode === stockCode && item.id !== excludeSkuId
        );
      },
      async list(companyId: string) {
        return [...getBucket(skus, companyId)];
      },
      async update(companyId: string, skuId: string, input: UpdateStockSkuInput) {
        const bucket = getBucket(skus, companyId);
        const index = bucket.findIndex((item) => item.id === skuId);

        if (index < 0) {
          return null;
        }

        const current = bucket[index];
        if (!current) {
          return null;
        }

        const next: StockSku = {
          ...current,
          ...input,
          packaging: input.packaging ?? current.packaging,
          prices: input.pricesIncl
            ? {
                p1: { excl: 8.7, incl: input.pricesIncl.p1 },
                p2: { excl: 9.57, incl: input.pricesIncl.p2 },
                p3: { excl: 10.43, incl: input.pricesIncl.p3 },
                p4: { excl: 11.3, incl: input.pricesIncl.p4 },
                p5: { excl: 12.17, incl: input.pricesIncl.p5 }
              }
            : current.prices,
          updatedAt: new Date().toISOString(),
          variantAttributes: input.variantAttributes ?? current.variantAttributes
        };

        bucket[index] = next;
        return next;
      },
      async updateSnapshot(companyId: string, sku: StockSku) {
        const bucket = getBucket(skus, companyId);
        const index = bucket.findIndex((item) => item.id === sku.id);
        bucket[index] = sku;
        return sku;
      }
    },
    stockTransactions: {
      async create(companyId, entry) {
        const next: StockTransaction = {
          ...entry,
          id: crypto.randomUUID()
        };

        getBucket(transactions, companyId).push(next);
        return next;
      },
      async listForSku(companyId, skuId) {
        return getBucket(transactions, companyId).filter((item) => item.skuId === skuId);
      }
    },
    // GRV repositories are not exercised by the stock-service fixture.
    suppliers: {} as StockRepositoryBundle["suppliers"],
    grvs: {} as StockRepositoryBundle["grvs"],
    customers: {} as StockRepositoryBundle["customers"],
    salesOrders: {} as StockRepositoryBundle["salesOrders"],
    invoices: {} as StockRepositoryBundle["invoices"],
    creditNotes: {} as StockRepositoryBundle["creditNotes"],
    accountPayments: {} as StockRepositoryBundle["accountPayments"],
    auditLogs: {} as StockRepositoryBundle["auditLogs"],
    salesDocumentNumbers: {} as StockRepositoryBundle["salesDocumentNumbers"]
  };
}

describe("StockCatalogService", () => {
  it("calculates exclusive prices and builds SKU records", async () => {
    const service = new StockCatalogService(createInMemoryBundle());
    const companyId = "company-a";
    const department = await service.createDepartment(companyId, {
      code: "BEV",
      name: "Beverages"
    });
    const parentItem = await service.createParentItem(companyId, {
      departmentId: department.id,
      itemName: "Cola"
    });

    const sku = await service.createStockSku(companyId, {
      barcode: "600100000001",
      description: "Cola Strawberry 12x100ml",
      lastCost: 8.5,
      packaging: {
        baseUom: "ml",
        conversionFactor: 1200,
        packLabel: "12x100ml"
      },
      parentItemId: parentItem.id,
      pricesIncl: {
        p1: 10,
        p2: 11,
        p3: 12,
        p4: 13,
        p5: 14
      },
      stockCode: "COLA-STR-12X100",
      supplierReference: "SUP-1",
      variantAttributes: [
        { name: "flavour", value: "Strawberry" }
      ]
    });

    expect(sku.prices.p1.excl).toBe(8.7);
    expect(sku.prices.p5.excl).toBe(12.17);
    expect(sku.status).toBe("active");
  });

  it("updates current on hand through opening balance transactions", async () => {
    const service = new StockCatalogService(createInMemoryBundle());
    const companyId = "company-b";
    const department = await service.createDepartment(companyId, {
      code: "BEV",
      name: "Beverages"
    });
    const parentItem = await service.createParentItem(companyId, {
      departmentId: department.id,
      itemName: "Cola"
    });
    const sku = await service.createStockSku(companyId, {
      barcode: "600100000002",
      description: "Cola Original 24x100ml",
      lastCost: 20,
      packaging: {
        baseUom: "ml",
        conversionFactor: 2400,
        packLabel: "24x100ml"
      },
      parentItemId: parentItem.id,
      pricesIncl: {
        p1: 24,
        p2: 25,
        p3: 26,
        p4: 27,
        p5: 28
      },
      stockCode: "COLA-ORG-24X100",
      variantAttributes: [
        { name: "flavour", value: "Original" }
      ]
    });

    const summary = await service.recordOpeningBalance(companyId, sku.id, {
      note: "Initial take-on",
      occurredAt: "2026-06-29T09:00:00.000Z",
      quantity: 4,
      unitCost: 20
    });

    expect(summary.currentOnHand).toBe(4);

    const refreshed = await service.getStockSku(companyId, sku.id);
    expect(refreshed.baseUnitQuantity).toBe(9600);
    expect(refreshed.quantityOnHand).toBe(4);
  });

  it("derives sold and purchase summary fields from stock movements", async () => {
    const service = new StockCatalogService(createInMemoryBundle());
    const companyId = "company-phase-6";
    const department = await service.createDepartment(companyId, {
      code: "BEV",
      name: "Beverages"
    });
    const parentItem = await service.createParentItem(companyId, {
      departmentId: department.id,
      itemName: "Cola"
    });
    const sku = await service.createStockSku(companyId, {
      barcode: "600100000022",
      description: "Cola Mixed Case",
      lastCost: 10,
      packaging: {
        baseUom: "ml",
        conversionFactor: 1200,
        packLabel: "12x100ml"
      },
      parentItemId: parentItem.id,
      pricesIncl: {
        p1: 12,
        p2: 13,
        p3: 14,
        p4: 15,
        p5: 16
      },
      stockCode: "COLA-MIX-12X100",
      variantAttributes: [
        { name: "flavour", value: "Mixed" }
      ]
    });

    await service.recordOpeningBalance(companyId, sku.id, {
      note: "Take-on",
      occurredAt: "2026-06-28T09:00:00.000Z",
      quantity: 10,
      unitCost: 9
    });
    await service.recordGrvReceipt(companyId, sku.id, {
      note: "GRV 1001",
      occurredAt: "2026-06-30T08:00:00.000Z",
      quantity: 5,
      referenceId: "grv-1001",
      referenceNumber: "GRV-1001",
      unitCost: 11
    });
    await service.recordGrvReceipt(companyId, sku.id, {
      note: "GRV 1002",
      occurredAt: "2026-07-01T08:00:00.000Z",
      quantity: 3,
      referenceId: "grv-1002",
      referenceNumber: "GRV-1002",
      unitCost: 12
    });
    await service.recordInvoiceIssue(companyId, sku.id, {
      note: "Invoice 2001",
      occurredAt: "2026-07-01T10:00:00.000Z",
      quantity: 4,
      referenceId: "inv-2001",
      referenceNumber: "INV-2001"
    });
    const summary = await service.recordInvoiceIssue(companyId, sku.id, {
      note: "Invoice 2002",
      occurredAt: "2026-07-02T10:00:00.000Z",
      quantity: 2,
      referenceId: "inv-2002",
      referenceNumber: "INV-2002"
    });

    expect(summary.currentOnHand).toBe(12);
    expect(summary.firstPurchasedAt).toBe("2026-06-30T08:00:00.000Z");
    expect(summary.lastPurchasedAt).toBe("2026-07-01T08:00:00.000Z");
    expect(summary.firstSoldAt).toBe("2026-07-01T10:00:00.000Z");
    expect(summary.lastSoldAt).toBe("2026-07-02T10:00:00.000Z");

    const refreshed = await service.getStockSku(companyId, sku.id);
    expect(refreshed.quantityOnHand).toBe(12);
    expect(refreshed.baseUnitQuantity).toBe(14400);
    expect(refreshed.lastCost).toBe(12);
    expect(refreshed.firstPurchasedAt).toBe("2026-06-30T08:00:00.000Z");
    expect(refreshed.lastSoldAt).toBe("2026-07-02T10:00:00.000Z");
  });

  it("blocks invoice issues that would drive stock below zero", async () => {
    const service = new StockCatalogService(createInMemoryBundle());
    const companyId = "company-phase-6-negative";
    const department = await service.createDepartment(companyId, {
      code: "BEV",
      name: "Beverages"
    });
    const parentItem = await service.createParentItem(companyId, {
      departmentId: department.id,
      itemName: "Cola"
    });
    const sku = await service.createStockSku(companyId, {
      barcode: "600100000023",
      description: "Cola Zero",
      lastCost: 8,
      packaging: {
        baseUom: "ml",
        conversionFactor: 1200,
        packLabel: "12x100ml"
      },
      parentItemId: parentItem.id,
      pricesIncl: {
        p1: 10,
        p2: 11,
        p3: 12,
        p4: 13,
        p5: 14
      },
      stockCode: "COLA-ZERO-12X100",
      variantAttributes: [
        { name: "flavour", value: "Zero" }
      ]
    });

    await service.recordOpeningBalance(companyId, sku.id, {
      note: "Take-on",
      occurredAt: "2026-06-28T09:00:00.000Z",
      quantity: 2,
      unitCost: 8
    });

    await expect(
      service.recordInvoiceIssue(companyId, sku.id, {
        note: "Invoice 3001",
        occurredAt: "2026-07-02T10:00:00.000Z",
        quantity: 3,
        referenceId: "inv-3001",
        referenceNumber: "INV-3001"
      })
    ).rejects.toMatchObject({
      code: "validation_error"
    });
  });

  it("rejects duplicate stock codes within a company", async () => {
    const service = new StockCatalogService(createInMemoryBundle());
    const companyId = "company-c";
    const department = await service.createDepartment(companyId, {
      code: "BEV",
      name: "Beverages"
    });
    const parentItem = await service.createParentItem(companyId, {
      departmentId: department.id,
      itemName: "Tonic"
    });

    const baseInput: CreateStockSkuInput = {
      barcode: "600100000003",
      description: "Tonic Lime 12x100ml",
      lastCost: 9,
      packaging: {
        baseUom: "ml",
        conversionFactor: 1200,
        packLabel: "12x100ml"
      },
      parentItemId: parentItem.id,
      pricesIncl: {
        p1: 10,
        p2: 10,
        p3: 10,
        p4: 10,
        p5: 10
      },
      stockCode: "TONIC-LIME-12X100",
      variantAttributes: [
        { name: "flavour", value: "Lime" }
      ]
    };

    await service.createStockSku(companyId, baseInput);

    await expect(
      service.createStockSku(companyId, {
        ...baseInput,
        barcode: "600100000004"
      })
    ).rejects.toMatchObject({
      code: "conflict"
    });
  });
});
