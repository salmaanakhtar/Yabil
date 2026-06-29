import { buildPriceBookFromInclusivePrices, type StockRepositoryBundle } from "@yabil/domain";
import type {
  CreateDepartmentInput,
  CreateParentItemInput,
  CreateStockSkuInput,
  Department,
  OpeningBalanceEntry,
  ParentItem,
  StockHistorySummary,
  StockMasterFilters,
  StockMasterRow,
  StockSku,
  UpdateParentItemInput,
  UpdateStockSkuInput
} from "@yabil/domain";

export function createInMemoryStockRepositoryBundle(): StockRepositoryBundle {
  const departments = new Map<string, Department[]>();
  const parentItems = new Map<string, ParentItem[]>();
  const stockSkus = new Map<string, StockSku[]>();
  const stockTransactions = new Map<string, OpeningBalanceEntry[]>();

  const ensureBucket = <T>(store: Map<string, T[]>, companyId: string): T[] => {
    const existing = store.get(companyId);

    if (existing) {
      return existing;
    }

    const next: T[] = [];
    store.set(companyId, next);
    return next;
  };

  const sortRows = (rows: StockMasterRow[], sortBy: StockMasterFilters["sortBy"]) => {
    return [...rows].sort((left, right) => {
      if (sortBy === "department") {
        return left.departmentName.localeCompare(right.departmentName);
      }

      if (sortBy === "description") {
        return left.description.localeCompare(right.description);
      }

      return left.stockCode.localeCompare(right.stockCode);
    });
  };

  return {
    departments: {
      async create(companyId: string, input: CreateDepartmentInput) {
        const now = new Date().toISOString();
        const next: Department = {
          code: input.code,
          companyId,
          createdAt: now,
          id: crypto.randomUUID(),
          name: input.name,
          status: "active",
          updatedAt: now
        };

        ensureBucket(departments, companyId).push(next);
        return next;
      },
      async getById(companyId: string, departmentId: string) {
        return ensureBucket(departments, companyId).find((item) => item.id === departmentId) ?? null;
      },
      async list(companyId: string) {
        return [...ensureBucket(departments, companyId)];
      }
    },
    parentItems: {
      async create(companyId: string, input: CreateParentItemInput) {
        const now = new Date().toISOString();
        const next: ParentItem = {
          companyId,
          createdAt: now,
          departmentId: input.departmentId,
          id: crypto.randomUUID(),
          itemName: input.itemName,
          status: "active",
          updatedAt: now
        };

        ensureBucket(parentItems, companyId).push(next);
        return next;
      },
      async getById(companyId: string, parentItemId: string) {
        return ensureBucket(parentItems, companyId).find((item) => item.id === parentItemId) ?? null;
      },
      async list(companyId: string) {
        return [...ensureBucket(parentItems, companyId)];
      },
      async update(companyId: string, parentItemId: string, input: UpdateParentItemInput) {
        const bucket = ensureBucket(parentItems, companyId);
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
        const sku = ensureBucket(stockSkus, companyId).find((item) => item.id === skuId);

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
        const departmentBucket = ensureBucket(departments, companyId);
        const parentBucket = ensureBucket(parentItems, companyId);
        const skuBucket = ensureBucket(stockSkus, companyId);

        const rows = skuBucket
          .filter((sku) => {
            if (filters.status && filters.status !== "all" && filters.status !== sku.status) {
              return false;
            }

            const parentItem = parentBucket.find((item) => item.id === sku.parentItemId);

            if (filters.departmentId && parentItem?.departmentId !== filters.departmentId) {
              return false;
            }

            if (filters.search) {
              const search = filters.search.toLowerCase();

              if (
                ![
                  sku.stockCode,
                  sku.barcode,
                  sku.description,
                  parentItem?.itemName ?? ""
                ].some((value) => value.toLowerCase().includes(search))
              ) {
                return false;
              }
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
              parentItemId: sku.parentItemId,
              prices: sku.prices,
              skuId: sku.id,
              status: sku.status,
              stockCode: sku.stockCode,
              supplierReference: sku.supplierReference
            };
          });

        return sortRows(rows, filters.sortBy);
      }
    },
    stockSkus: {
      async create(companyId: string, input: CreateStockSkuInput) {
        const now = new Date().toISOString();
        const next: StockSku = {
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
          prices: buildPriceBookFromInclusivePrices(input.pricesIncl),
          baseUnitQuantity: 0,
          quantityOnHand: 0,
          status: "active",
          stockCode: input.stockCode,
          supplierId: input.supplierId ?? null,
          supplierReference: input.supplierReference ?? null,
          updatedAt: now,
          variantAttributes: input.variantAttributes
        };

        ensureBucket(stockSkus, companyId).push(next);
        return next;
      },
      async getById(companyId: string, skuId: string) {
        return ensureBucket(stockSkus, companyId).find((item) => item.id === skuId) ?? null;
      },
      async isBarcodeTaken(companyId: string, barcode: string, excludeSkuId?: string) {
        return ensureBucket(stockSkus, companyId).some(
          (item) => item.barcode === barcode && item.id !== excludeSkuId
        );
      },
      async isStockCodeTaken(companyId: string, stockCode: string, excludeSkuId?: string) {
        return ensureBucket(stockSkus, companyId).some(
          (item) => item.stockCode === stockCode && item.id !== excludeSkuId
        );
      },
      async list(companyId: string) {
        return [...ensureBucket(stockSkus, companyId)];
      },
      async update(companyId: string, skuId: string, input: UpdateStockSkuInput) {
        const bucket = ensureBucket(stockSkus, companyId);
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
          lastCost: input.lastCost ?? current.lastCost,
          packaging: input.packaging ?? current.packaging,
          prices: input.pricesIncl
            ? buildPriceBookFromInclusivePrices(input.pricesIncl)
            : current.prices,
          updatedAt: new Date().toISOString(),
          variantAttributes: input.variantAttributes ?? current.variantAttributes
        };

        bucket[index] = next;
        return next;
      },
      async updateSnapshot(companyId: string, sku: StockSku) {
        const bucket = ensureBucket(stockSkus, companyId);
        const index = bucket.findIndex((item) => item.id === sku.id);

        if (index >= 0) {
          bucket[index] = sku;
        }

        return sku;
      }
    },
    stockTransactions: {
      async createOpeningBalance(companyId: string, entry: Omit<OpeningBalanceEntry, "id">) {
        const next: OpeningBalanceEntry = {
          ...entry,
          id: crypto.randomUUID()
        };

        ensureBucket(stockTransactions, companyId).push(next);
        return next;
      },
      async listForSku(companyId: string, skuId: string) {
        return ensureBucket(stockTransactions, companyId).filter((entry) => entry.skuId === skuId);
      }
    }
  };
}
