import {
  COMPANY_COLLECTIONS,
  buildPriceBookFromInclusivePrices,
  roundCurrency,
  type StockRepositoryBundle
} from "@yabil/domain";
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
import { type Collection, type Db } from "mongodb";

import { MongoTenantProvider } from "./mongo-tenant-provider.js";

type DepartmentDocument = Department & { _id: string };
type ParentItemDocument = ParentItem & { _id: string };
type StockSkuDocument = StockSku & { _id: string };
type OpeningBalanceDocument = OpeningBalanceEntry & { _id: string };
type WithoutMongoId<T extends { _id: string }> = Omit<T, "_id">;

export function createMongoStockRepositoryBundle(
  tenantProvider: MongoTenantProvider
): StockRepositoryBundle {
  async function getDb(companyId: string): Promise<Db> {
    return tenantProvider.getCompanyDatabase(companyId);
  }

  async function getDepartments(companyId: string): Promise<Collection<DepartmentDocument>> {
    const db = await getDb(companyId);
    return db.collection<DepartmentDocument>(COMPANY_COLLECTIONS.departments);
  }

  async function getParentItems(companyId: string): Promise<Collection<ParentItemDocument>> {
    const db = await getDb(companyId);
    return db.collection<ParentItemDocument>(COMPANY_COLLECTIONS.parentItems);
  }

  async function getStockSkus(companyId: string): Promise<Collection<StockSkuDocument>> {
    const db = await getDb(companyId);
    return db.collection<StockSkuDocument>(COMPANY_COLLECTIONS.stockSkus);
  }

  async function getStockTransactions(
    companyId: string
  ): Promise<Collection<OpeningBalanceDocument>> {
    const db = await getDb(companyId);
    return db.collection<OpeningBalanceDocument>(COMPANY_COLLECTIONS.stockTransactions);
  }

  async function ensureIndexes(companyId: string): Promise<void> {
    const [departmentCollection, stockSkuCollection] = await Promise.all([
      getDepartments(companyId),
      getStockSkus(companyId)
    ]);

    await Promise.all([
      departmentCollection.createIndex({ code: 1 }, { unique: true }),
      stockSkuCollection.createIndex({ barcode: 1 }, { unique: true }),
      stockSkuCollection.createIndex({ stockCode: 1 }, { unique: true })
    ]);
  }

  async function buildRows(
    companyId: string,
    filters: StockMasterFilters
  ): Promise<StockMasterRow[]> {
    const [departmentCollection, parentItemCollection, stockSkuCollection] = await Promise.all([
      getDepartments(companyId),
      getParentItems(companyId),
      getStockSkus(companyId)
    ]);

    const [departments, parentItems, skus] = await Promise.all([
      departmentCollection.find({}).toArray(),
      parentItemCollection.find({}).toArray(),
      stockSkuCollection.find({}).toArray()
    ]);

    const rows: StockMasterRow[] = skus
      .filter((sku) => {
        if (filters.status && filters.status !== "all" && sku.status !== filters.status) {
          return false;
        }

        const parentItem = parentItems.find((item) => item.id === sku.parentItemId);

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
          .map((sku: StockSkuDocument) => {
            const parentItem = parentItems.find((item) => item.id === sku.parentItemId);
            const department = departments.find((item) => item.id === parentItem?.departmentId);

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

    return rows.sort((left, right) => {
      if (filters.sortBy === "department") {
        return left.departmentName.localeCompare(right.departmentName);
      }

      if (filters.sortBy === "description") {
        return left.description.localeCompare(right.description);
      }

      return left.stockCode.localeCompare(right.stockCode);
    });
  }

  return {
    departments: {
      async create(companyId: string, input: CreateDepartmentInput) {
        await ensureIndexes(companyId);
        const collection = await getDepartments(companyId);
        const now = new Date().toISOString();
        const id = crypto.randomUUID();
        const department: DepartmentDocument = {
          _id: id,
          code: input.code,
          companyId,
          createdAt: now,
          id,
          name: input.name,
          status: "active",
          updatedAt: now
        };

        await collection.insertOne(department);
        return stripId(department) as Department;
      },
      async getById(companyId: string, departmentId: string) {
        const collection = await getDepartments(companyId);
        const department = await collection.findOne({ _id: departmentId });
        return department ? (stripId(department) as Department) : null;
      },
      async list(companyId: string) {
        const collection = await getDepartments(companyId);
        const departments = await collection.find({}).sort({ name: 1 }).toArray();
        return departments.map((department) => stripId(department) as Department);
      }
    },
    parentItems: {
      async create(companyId: string, input: CreateParentItemInput) {
        const collection = await getParentItems(companyId);
        const now = new Date().toISOString();
        const id = crypto.randomUUID();
        const parentItem: ParentItemDocument = {
          _id: id,
          companyId,
          createdAt: now,
          departmentId: input.departmentId,
          id,
          itemName: input.itemName,
          status: "active",
          updatedAt: now
        };

        await collection.insertOne(parentItem);
        return stripId(parentItem) as ParentItem;
      },
      async getById(companyId: string, parentItemId: string) {
        const collection = await getParentItems(companyId);
        const parentItem = await collection.findOne({ _id: parentItemId });
        return parentItem ? (stripId(parentItem) as ParentItem) : null;
      },
      async list(companyId: string) {
        const collection = await getParentItems(companyId);
        const parentItems = await collection.find({}).sort({ itemName: 1 }).toArray();
        return parentItems.map((parentItem) => stripId(parentItem) as ParentItem);
      },
      async update(companyId: string, parentItemId: string, input: UpdateParentItemInput) {
        const collection = await getParentItems(companyId);
        const updatedAt = new Date().toISOString();

        const result = await collection.findOneAndUpdate(
          { _id: parentItemId },
          { $set: { ...input, updatedAt } },
          { returnDocument: "after" }
        );

        return result ? (stripId(result) as ParentItem) : null;
      }
    },
    stockReadModels: {
      async buildHistorySummary(companyId: string, skuId: string): Promise<StockHistorySummary | null> {
        const collection = await getStockSkus(companyId);
        const sku = await collection.findOne({ _id: skuId });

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
      async buildStockMasterRows(companyId: string, filters: StockMasterFilters) {
        return buildRows(companyId, filters);
      }
    },
    stockSkus: {
      async create(companyId: string, input: CreateStockSkuInput) {
        await ensureIndexes(companyId);
        const collection = await getStockSkus(companyId);
        const now = new Date().toISOString();
        const id = crypto.randomUUID();
        const sku: StockSkuDocument = {
          _id: id,
          barcode: input.barcode,
          companyId,
          createdAt: now,
          description: input.description,
          firstPurchasedAt: null,
          firstSoldAt: null,
          id,
          lastCost: roundCurrency(input.lastCost),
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

        await collection.insertOne(sku);
        return stripId(sku) as StockSku;
      },
      async getById(companyId: string, skuId: string) {
        const collection = await getStockSkus(companyId);
        const sku = await collection.findOne({ _id: skuId });
        return sku ? (stripId(sku) as StockSku) : null;
      },
      async isBarcodeTaken(companyId: string, barcode: string, excludeSkuId?: string) {
        const collection = await getStockSkus(companyId);
        const sku = await collection.findOne({
          barcode,
          ...(excludeSkuId ? { _id: { $ne: excludeSkuId } } : {})
        });
        return sku !== null;
      },
      async isStockCodeTaken(companyId: string, stockCode: string, excludeSkuId?: string) {
        const collection = await getStockSkus(companyId);
        const sku = await collection.findOne({
          stockCode,
          ...(excludeSkuId ? { _id: { $ne: excludeSkuId } } : {})
        });
        return sku !== null;
      },
      async list(companyId: string) {
        const collection = await getStockSkus(companyId);
        const skus = await collection.find({}).sort({ stockCode: 1 }).toArray();
        return skus.map((sku) => stripId(sku) as StockSku);
      },
      async update(companyId: string, skuId: string, input: UpdateStockSkuInput) {
        const collection = await getStockSkus(companyId);
        const existing = await collection.findOne({ _id: skuId });

        if (!existing) {
          return null;
        }

        const nextPrices = input.pricesIncl
          ? buildPriceBookFromInclusivePrices(input.pricesIncl)
          : existing.prices;
        const updatedAt = new Date().toISOString();

        const result = await collection.findOneAndUpdate(
          { _id: skuId },
          {
            $set: {
              ...input,
              lastCost:
                input.lastCost !== undefined ? roundCurrency(input.lastCost) : existing.lastCost,
              packaging: input.packaging ?? existing.packaging,
              prices: nextPrices,
              updatedAt,
              variantAttributes: input.variantAttributes ?? existing.variantAttributes
            }
          },
          { returnDocument: "after" }
        );

        return result ? (stripId(result) as StockSku) : null;
      },
      async updateSnapshot(companyId: string, sku: StockSku) {
        const collection = await getStockSkus(companyId);
        await collection.replaceOne({ _id: sku.id }, withMongoId(sku));
        return sku;
      }
    },
    stockTransactions: {
      async createOpeningBalance(companyId: string, entry: Omit<OpeningBalanceEntry, "id">) {
        const collection = await getStockTransactions(companyId);
        const id = crypto.randomUUID();
        const next: OpeningBalanceDocument = {
          ...entry,
          _id: id,
          id
        };

        await collection.insertOne(next);
        return stripId(next) as OpeningBalanceEntry;
      },
      async listForSku(companyId: string, skuId: string) {
        const collection = await getStockTransactions(companyId);
        const entries = await collection.find({ skuId }).sort({ occurredAt: 1 }).toArray();
        return entries.map((entry) => stripId(entry) as OpeningBalanceEntry);
      }
    }
  };
}

function stripId<T extends { _id: string }>(document: T): WithoutMongoId<T> {
  const { _id: _removed, ...rest } = document;
  return rest as WithoutMongoId<T>;
}

function withMongoId<T extends { id: string }>(document: T): T & { _id: string } {
  return {
    ...document,
    _id: document.id
  };
}
