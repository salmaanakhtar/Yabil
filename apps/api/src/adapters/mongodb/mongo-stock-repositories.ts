import {
  COMPANY_COLLECTIONS,
  buildPriceBookFromInclusivePrices,
  roundCurrency,
  type StockRepositoryBundle
} from "@yabil/domain";
import type {
  CreateDepartmentInput,
  AuditLogEntry,
  CreateParentItemInput,
  CreateStockSkuInput,
  AccountPayment,
  Department,
  GrvDocument,
  GrvFilters,
  ParentItem,
  StockHistorySummary,
  StockMasterFilters,
  StockMasterRow,
  StockSku,
  StockTransaction,
  Supplier,
  CreateSupplierInput,
  UpdateSupplierInput,
  UpdateParentItemInput,
  UpdateStockSkuInput
} from "@yabil/domain";
import type { CreditNoteDocument, Customer, CreateCustomerInput, InvoiceDocument, SalesDocumentFilters, SalesOrderDocument, UpdateCustomerInput } from "@yabil/domain";
import { deriveOpeningBalanceExcl } from "@yabil/domain";
import { type Collection, type Db, type Filter, type FindCursor } from "mongodb";

import { MongoTenantProvider } from "./mongo-tenant-provider.js";

type DepartmentDocument = Department & { _id: string };
type ParentItemDocument = ParentItem & { _id: string };
type StockSkuDocument = StockSku & { _id: string };
type StockTransactionDocument = StockTransaction & { _id: string };
type SupplierDocument = Supplier & { _id: string };
type GrvDocumentRecord = GrvDocument & { _id: string };
type CustomerDocument = Customer & { _id: string };
type SalesOrderDocumentRecord = SalesOrderDocument & { _id: string };
type InvoiceDocumentRecord = InvoiceDocument & { _id: string };
type CreditNoteDocumentRecord = CreditNoteDocument & { _id: string };
type AccountPaymentDocument = AccountPayment & { _id: string };
type AuditLogDocument = AuditLogEntry & { _id: string };
type WithoutMongoId<T extends { _id: string }> = Omit<T, "_id">;

export function createMongoStockRepositoryBundle(
  tenantProvider: MongoTenantProvider
): StockRepositoryBundle {
  const companyIndexPromises = new Map<string, Promise<void>>();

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
  ): Promise<Collection<StockTransactionDocument>> {
    const db = await getDb(companyId);
    return db.collection<StockTransactionDocument>(COMPANY_COLLECTIONS.stockTransactions);
  }

  async function getSuppliers(companyId: string): Promise<Collection<SupplierDocument>> {
    const db = await getDb(companyId);
    return db.collection<SupplierDocument>(COMPANY_COLLECTIONS.suppliers);
  }

  async function getGrvs(companyId: string): Promise<Collection<GrvDocumentRecord>> {
    const db = await getDb(companyId);
    return db.collection<GrvDocumentRecord>(COMPANY_COLLECTIONS.grvs);
  }
  async function getCustomers(companyId: string): Promise<Collection<CustomerDocument>> { const db = await getDb(companyId); return db.collection<CustomerDocument>(COMPANY_COLLECTIONS.customers); }
  async function getSalesOrders(companyId: string): Promise<Collection<SalesOrderDocumentRecord>> { const db = await getDb(companyId); return db.collection<SalesOrderDocumentRecord>(COMPANY_COLLECTIONS.salesOrders); }
  async function getInvoices(companyId: string): Promise<Collection<InvoiceDocumentRecord>> { const db = await getDb(companyId); return db.collection<InvoiceDocumentRecord>(COMPANY_COLLECTIONS.invoices); }
  async function getCreditNotes(companyId: string): Promise<Collection<CreditNoteDocumentRecord>> { const db = await getDb(companyId); return db.collection<CreditNoteDocumentRecord>(COMPANY_COLLECTIONS.creditNotes); }
  async function getAccountPayments(companyId: string): Promise<Collection<AccountPaymentDocument>> { const db = await getDb(companyId); return db.collection<AccountPaymentDocument>(COMPANY_COLLECTIONS.accountPayments); }
  async function getAuditLogs(companyId: string): Promise<Collection<AuditLogDocument>> { const db = await getDb(companyId); return db.collection<AuditLogDocument>(COMPANY_COLLECTIONS.auditLogs); }

  async function ensureIndexes(companyId: string): Promise<void> {
    const existing = companyIndexPromises.get(companyId);

    if (existing) {
      return existing;
    }

    const indexesPromise = createIndexes(companyId);
    companyIndexPromises.set(companyId, indexesPromise);

    try {
      await indexesPromise;
    } catch (error) {
      companyIndexPromises.delete(companyId);
      throw error;
    }
  }

  async function createIndexes(companyId: string): Promise<void> {
    const [departmentCollection, stockSkuCollection, supplierCollection, grvCollection, customerCollection, salesOrderCollection, invoiceCollection, creditNoteCollection, paymentCollection, auditLogCollection] = await Promise.all([
      getDepartments(companyId),
      getStockSkus(companyId),
      getSuppliers(companyId),
      getGrvs(companyId), getCustomers(companyId), getSalesOrders(companyId), getInvoices(companyId), getCreditNotes(companyId), getAccountPayments(companyId), getAuditLogs(companyId)
    ]);

    await Promise.all([
      departmentCollection.createIndex({ code: 1 }, { unique: true }),
      stockSkuCollection.createIndex({ barcode: 1 }, { unique: true }),
      stockSkuCollection.createIndex({ stockCode: 1 }, { unique: true }),
      stockSkuCollection.createIndex({ status: 1, stockCode: 1 }),
      supplierCollection.createIndex({ code: 1 }, { unique: true }),
      grvCollection.createIndex({ grvNumber: 1 }, { unique: true }),
      grvCollection.createIndex({ status: 1, receivedAt: -1 }),
      grvCollection.createIndex({ supplierId: 1, receivedAt: -1 }),
      customerCollection.createIndex({ code: 1 }, { unique: true }),
      customerCollection.createIndex({ name: 1 }, { unique: true }),
      salesOrderCollection.createIndex({ salesOrderNumber: 1 }, { unique: true }),
      salesOrderCollection.createIndex({ customerId: 1, orderDate: -1 }),
      invoiceCollection.createIndex({ invoiceNumber: 1 }, { unique: true }),
      invoiceCollection.createIndex({ customerId: 1, issuedAt: -1 }),
      creditNoteCollection.createIndex({ creditNoteNumber: 1 }, { unique: true }),
      creditNoteCollection.createIndex({ customerId: 1, issuedAt: -1 }),
      creditNoteCollection.createIndex({ invoiceId: 1, issuedAt: -1 }),
      paymentCollection.createIndex({ partyType: 1, partyId: 1, occurredAt: -1 }),
      auditLogCollection.createIndex({ occurredAt: -1 }),
      (await getParentItems(companyId)).createIndex({ departmentId: 1, itemName: 1 }),
      (await getStockTransactions(companyId)).createIndex({ skuId: 1, occurredAt: 1 }),
      (await getStockTransactions(companyId)).createIndex({ referenceId: 1, occurredAt: 1 })
    ]);
  }

  async function buildRows(
    companyId: string,
    filters: StockMasterFilters
  ): Promise<StockMasterRow[]> {
    await ensureIndexes(companyId);

    const [departmentCollection, parentItemCollection, stockSkuCollection] = await Promise.all([
      getDepartments(companyId),
      getParentItems(companyId),
      getStockSkus(companyId)
    ]);

    const parentFilter: Filter<ParentItemDocument> = filters.departmentId
      ? { departmentId: filters.departmentId }
      : {};
    const parentItems = await parentItemCollection.find(parentFilter).toArray();
    const parentIds = parentItems.map((item) => item.id);
    const skuFilter: Filter<StockSkuDocument> = {
      ...(filters.status && filters.status !== "all" ? { status: filters.status } : {}),
      ...(filters.departmentId ? { parentItemId: { $in: parentIds } } : {})
    };

    if (filters.search) {
      const search = new RegExp(escapeRegExp(filters.search), "i");
      const matchingParentIds = parentItems
        .filter((item) => search.test(item.itemName))
        .map((item) => item.id);

      skuFilter.$or = [
        { stockCode: search },
        { barcode: search },
        { description: search },
        { parentItemId: { $in: matchingParentIds } }
      ];
    }

    const [departments, skus] = await Promise.all([
      departmentCollection.find({}).toArray(),
      stockSkuCollection.find(skuFilter).toArray()
    ]);

    const rows: StockMasterRow[] = skus
      .filter((sku) => {
        const parentItem = parentItems.find((item) => item.id === sku.parentItemId);
        return Boolean(parentItem);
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
          lastCost: sku.lastCost,
          parentItemId: sku.parentItemId,
          prices: sku.prices,
          skuId: sku.id,
          status: sku.status,
          stockCode: sku.stockCode,
          supplierReference: sku.supplierReference
        };
      });

    const sortedRows = rows.sort((left, right) => {
      if (filters.sortBy === "department") {
        return left.departmentName.localeCompare(right.departmentName);
      }

      if (filters.sortBy === "description") {
        return left.description.localeCompare(right.description);
      }

      return left.stockCode.localeCompare(right.stockCode);
    });

    return paginate(sortedRows, filters);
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
        await ensureIndexes(companyId);
        const collection = await getDepartments(companyId);
        const department = await collection.findOne({ _id: departmentId });
        return department ? (stripId(department) as Department) : null;
      },
      async list(companyId: string) {
        await ensureIndexes(companyId);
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
        await ensureIndexes(companyId);
        const collection = await getParentItems(companyId);
        const parentItem = await collection.findOne({ _id: parentItemId });
        return parentItem ? (stripId(parentItem) as ParentItem) : null;
      },
      async list(companyId: string) {
        await ensureIndexes(companyId);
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
        const [skuCollection, transactionCollection] = await Promise.all([
          getStockSkus(companyId),
          getStockTransactions(companyId)
        ]);
        const sku = await skuCollection.findOne({ _id: skuId });

        if (!sku) {
          return null;
        }

        const transactions = await transactionCollection
          .find({ skuId })
          .sort({ occurredAt: 1 })
          .toArray();
        const purchaseDates = transactions
          .filter((entry) => entry.type === "grv_receipt")
          .map((entry) => entry.occurredAt);
        const soldDates = transactions
          .filter((entry) => entry.type === "invoice_issue")
          .map((entry) => entry.occurredAt);
        const currentOnHand = transactions.reduce((total, entry) => {
          if (entry.type === "invoice_issue") {
            return total - entry.quantity;
          }

          return total + entry.quantity;
        }, 0);

        return {
          currentOnHand,
          firstPurchasedAt: purchaseDates[0] ?? null,
          firstSoldAt: soldDates[0] ?? null,
          lastPurchasedAt: purchaseDates[purchaseDates.length - 1] ?? null,
          lastSoldAt: soldDates[soldDates.length - 1] ?? null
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
          priceBaseline: buildPriceBookFromInclusivePrices(input.pricesIncl),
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
        await ensureIndexes(companyId);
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
        await ensureIndexes(companyId);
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
      async create(companyId: string, entry: Omit<StockTransaction, "id">) {
        const collection = await getStockTransactions(companyId);
        const id = crypto.randomUUID();
        const next: StockTransactionDocument = {
          ...entry,
          _id: id,
          id
        };

        await collection.insertOne(next);
        return stripId(next) as StockTransaction;
      },
      async listForSku(companyId: string, skuId: string) {
        await ensureIndexes(companyId);
        const collection = await getStockTransactions(companyId);
        const entries = await collection.find({ skuId }).sort({ occurredAt: 1 }).toArray();
        return entries.map((entry) => stripId(entry) as StockTransaction);
      },
      async listForReference(companyId: string, referenceId: string) {
        await ensureIndexes(companyId);
        const collection = await getStockTransactions(companyId);
        const entries = await collection.find({ referenceId }).sort({ occurredAt: 1 }).toArray();
        return entries.map((entry) => stripId(entry) as StockTransaction);
      },
      async reverseForReference(companyId: string, referenceId: string) {
        const collection = await getStockTransactions(companyId);
        await collection.updateMany({ referenceId, status: { $ne: "reversed" } }, { $set: { status: "reversed" } });
      }
    },
    suppliers: {
      async create(companyId: string, input: CreateSupplierInput) {
        await ensureIndexes(companyId);
        const collection = await getSuppliers(companyId);
        const now = new Date().toISOString();
        const id = crypto.randomUUID();
        const supplier: SupplierDocument = { _id: id, ...emptySupplierProfile(input, now), companyId, createdAt: now, id, updatedAt: now };
        await collection.insertOne(supplier);
        return stripId(supplier) as Supplier;
      },
      async getById(companyId: string, supplierId: string) {
        await ensureIndexes(companyId);
        const collection = await getSuppliers(companyId);
        const supplier = await collection.findOne({ _id: supplierId });
        return supplier ? (stripId(supplier) as Supplier) : null;
      },
      async isCodeTaken(companyId: string, code: string, excludeSupplierId?: string) {
        const collection = await getSuppliers(companyId);
        return (await collection.findOne({ code, ...(excludeSupplierId ? { _id: { $ne: excludeSupplierId } } : {}) })) !== null;
      },
      async list(companyId: string) {
        await ensureIndexes(companyId);
        const collection = await getSuppliers(companyId);
        return (await collection.find({}).sort({ name: 1 }).toArray()).map((supplier) => stripId(supplier) as Supplier);
      },
      async update(companyId: string, supplierId: string, input: UpdateSupplierInput) {
        const collection = await getSuppliers(companyId);
        const result = await collection.findOneAndUpdate(
          { _id: supplierId },
          { $set: { ...input, updatedAt: new Date().toISOString() } },
          { returnDocument: "after" }
        );
        return result ? (stripId(result) as Supplier) : null;
      }
    },
    grvs: {
      async create(companyId: string, document: Omit<GrvDocument, "id">) {
        await ensureIndexes(companyId);
        const collection = await getGrvs(companyId);
        const id = crypto.randomUUID();
        const grv: GrvDocumentRecord = { _id: id, ...document, id };
        await collection.insertOne(grv);
        return stripId(grv) as GrvDocument;
      },
      async getById(companyId: string, grvId: string) {
        await ensureIndexes(companyId);
        const collection = await getGrvs(companyId);
        const grv = await collection.findOne({ _id: grvId });
        return grv ? (stripId(grv) as GrvDocument) : null;
      },
      async list(companyId: string, filters: GrvFilters) {
        await ensureIndexes(companyId);
        const collection = await getGrvs(companyId);
        const query = buildGrvFilter(filters);
        const grvs = await paginateCursor(collection.find(query).sort({ receivedAt: -1 }), filters).toArray();
        return grvs.map((grv) => stripId(grv) as GrvDocument);
      },
      async nextNumber(companyId: string) {
        const db = await getDb(companyId);
        const counter = await db.collection<{ _id: string; sequence: number }>(COMPANY_COLLECTIONS.grvCounters).findOneAndUpdate(
          { _id: "grv" },
          { $inc: { sequence: 1 } },
          { returnDocument: "after", upsert: true }
        );
        return `GRV-${String(counter?.sequence ?? 1).padStart(6, "0")}`;
      },
      async update(companyId: string, grvId: string, document: GrvDocument) {
        const collection = await getGrvs(companyId);
        await collection.replaceOne({ _id: grvId }, withMongoId(document));
        return document;
      }
    },
    customers: {
      async create(companyId: string, input: CreateCustomerInput) {
        await ensureIndexes(companyId); const collection = await getCustomers(companyId); const now = new Date().toISOString(); const id = crypto.randomUUID();
        const customer: CustomerDocument = { _id: id, ...emptyCustomerProfile(input, now), companyId, createdAt: now, id, status: "active", updatedAt: now };
        await collection.insertOne(customer); return stripId(customer) as Customer;
      },
      async getById(companyId: string, customerId: string) { await ensureIndexes(companyId); const item = await (await getCustomers(companyId)).findOne({ _id: customerId }); return item ? stripId(item) as Customer : null; },
      async isCodeTaken(companyId: string, code: string, excludeCustomerId?: string) { return (await (await getCustomers(companyId)).findOne({ code, ...(excludeCustomerId ? { _id: { $ne: excludeCustomerId } } : {}) })) !== null; },
      async isNameTaken(companyId: string, name: string, excludeCustomerId?: string) { return (await (await getCustomers(companyId)).findOne({ name, ...(excludeCustomerId ? { _id: { $ne: excludeCustomerId } } : {}) })) !== null; },
      async list(companyId: string) { await ensureIndexes(companyId); return (await (await getCustomers(companyId)).find({}).sort({ name: 1 }).toArray()).map((item) => stripId(item) as Customer); },
      async update(companyId: string, customerId: string, input: UpdateCustomerInput | Pick<Customer, "outstandingBalance" | "outstandingBalanceExcl">) { const result = await (await getCustomers(companyId)).findOneAndUpdate({ _id: customerId }, { $set: { ...input, updatedAt: new Date().toISOString() } }, { returnDocument: "after" }); return result ? stripId(result) as Customer : null; }
    },
    salesOrders: {
      async create(companyId: string, document: Omit<SalesOrderDocument, "id">) { await ensureIndexes(companyId); const collection = await getSalesOrders(companyId); const id = crypto.randomUUID(); const item: SalesOrderDocumentRecord = { _id: id, ...document, id }; await collection.insertOne(item); return stripId(item) as SalesOrderDocument; },
      async delete(companyId: string, salesOrderId: string) { await (await getSalesOrders(companyId)).deleteOne({ _id: salesOrderId }); },
      async getById(companyId: string, salesOrderId: string) { await ensureIndexes(companyId); const item = await (await getSalesOrders(companyId)).findOne({ _id: salesOrderId }); return item ? stripId(item) as SalesOrderDocument : null; },
      async list(companyId: string, filters: SalesDocumentFilters) { await ensureIndexes(companyId); const items = await paginateCursor((await getSalesOrders(companyId)).find(buildSalesDocumentFilter(filters, "salesOrderNumber")).sort({ orderDate: -1 }), filters).toArray(); return items.map((item) => stripId(item) as SalesOrderDocument); },
      async update(companyId: string, salesOrderId: string, document: SalesOrderDocument) { await (await getSalesOrders(companyId)).replaceOne({ _id: salesOrderId }, withMongoId(document)); return document; }
    },
    invoices: {
      async create(companyId: string, document: Omit<InvoiceDocument, "id">) { await ensureIndexes(companyId); const collection = await getInvoices(companyId); const id = crypto.randomUUID(); const item: InvoiceDocumentRecord = { _id: id, ...document, id }; await collection.insertOne(item); return stripId(item) as InvoiceDocument; },
      async delete(companyId: string, invoiceId: string) { await (await getInvoices(companyId)).deleteOne({ _id: invoiceId }); },
      async getById(companyId: string, invoiceId: string) { await ensureIndexes(companyId); const item = await (await getInvoices(companyId)).findOne({ _id: invoiceId }); return item ? stripId(item) as InvoiceDocument : null; },
      async list(companyId: string, filters: SalesDocumentFilters) { await ensureIndexes(companyId); const items = await paginateCursor((await getInvoices(companyId)).find(buildSalesDocumentFilter(filters, "invoiceNumber")).sort({ issuedAt: -1 }), filters).toArray(); return items.map((item) => stripId(item) as InvoiceDocument); }
    },
    creditNotes: {
      async create(companyId: string, document: Omit<CreditNoteDocument, "id">) { await ensureIndexes(companyId); const id = crypto.randomUUID(); const item: CreditNoteDocumentRecord = { _id: id, ...document, id }; await (await getCreditNotes(companyId)).insertOne(item); return stripId(item) as CreditNoteDocument; },
      async delete(companyId: string, creditNoteId: string) { await (await getCreditNotes(companyId)).deleteOne({ _id: creditNoteId }); },
      async listForInvoice(companyId: string, invoiceId: string) { await ensureIndexes(companyId); return (await (await getCreditNotes(companyId)).find({ invoiceId }).sort({ issuedAt: -1 }).toArray()).map((item) => stripId(item) as CreditNoteDocument); },
      async listForCustomer(companyId: string, customerId: string) { await ensureIndexes(companyId); return (await (await getCreditNotes(companyId)).find({ customerId }).sort({ issuedAt: -1 }).toArray()).map((item) => stripId(item) as CreditNoteDocument); }
    },
    accountPayments: {
      async create(companyId: string, payment: Omit<AccountPayment, "id">) { await ensureIndexes(companyId); const id = crypto.randomUUID(); const item: AccountPaymentDocument = { _id: id, ...payment, allocations: payment.allocations ?? [], id }; await (await getAccountPayments(companyId)).insertOne(item); return stripId(item) as AccountPayment; },
      async getById(companyId: string, paymentId: string) { await ensureIndexes(companyId); const item = await (await getAccountPayments(companyId)).findOne({ _id: paymentId }); return item ? stripId(item) as AccountPayment : null; },
      async listForParty(companyId: string, partyType: "customer" | "supplier", partyId: string) { await ensureIndexes(companyId); return (await (await getAccountPayments(companyId)).find({ partyId, partyType }).sort({ occurredAt: -1 }).toArray()).map((item) => stripId(item) as AccountPayment); },
      async void(companyId: string, paymentId: string, input: Pick<AccountPayment, "voidedAt" | "voidedByUserId" | "voidReason">) { const result = await (await getAccountPayments(companyId)).findOneAndUpdate({ _id: paymentId }, { $set: { ...input, status: "voided" } }, { returnDocument: "after" }); return result ? stripId(result) as AccountPayment : null; }
      ,async replaceAllocations(companyId: string, paymentId: string, allocations: AccountPayment["allocations"]) { const result = await (await getAccountPayments(companyId)).findOneAndUpdate({ _id: paymentId }, { $set: { allocations } }, { returnDocument: "after" }); return result ? stripId(result) as AccountPayment : null; }
    },
    auditLogs: {
      async create(companyId: string, entry: Omit<AuditLogEntry, "id">) { await ensureIndexes(companyId); const id = crypto.randomUUID(); const item: AuditLogDocument = { _id: id, ...entry, id }; await (await getAuditLogs(companyId)).insertOne(item); return stripId(item) as AuditLogEntry; },
      async list(companyId: string, limit: number) { await ensureIndexes(companyId); return (await (await getAuditLogs(companyId)).find({}).sort({ occurredAt: -1 }).limit(limit).toArray()).map((item) => stripId(item) as AuditLogEntry); }
    },
    salesDocumentNumbers: {
      async nextNumber(companyId: string, prefix: "SO" | "INV" | "CN") { const db = await getDb(companyId); const counter = await db.collection<{ _id: string; sequence: number }>(COMPANY_COLLECTIONS.salesDocumentCounters).findOneAndUpdate({ _id: "sales" }, { $inc: { sequence: 1 } }, { returnDocument: "after", upsert: true }); return `${prefix}-${String(counter?.sequence ?? 1).padStart(6, "0")}`; }
    }
  };
}

function emptySupplierProfile(input: CreateSupplierInput, now: string): Omit<Supplier, "companyId" | "createdAt" | "id" | "updatedAt"> {
  const openingBalance = input.openingBalance ?? 0;
  return { billingAddress: input.billingAddress ?? null, code: input.code, contactName: input.contactName ?? null, email: input.email ?? null, name: input.name, note: input.note ?? null, openingBalance, openingBalanceAt: input.openingBalanceAt ?? now, openingBalanceExcl: deriveOpeningBalanceExcl(openingBalance), outstandingBalance: openingBalance, outstandingBalanceExcl: deriveOpeningBalanceExcl(openingBalance), phone: input.phone ?? null, physicalAddress: input.physicalAddress ?? null, remittanceAddress: input.remittanceAddress ?? null, status: "active", tradingName: input.tradingName ?? null, vatNumber: input.vatNumber ?? null };
}

function emptyCustomerProfile(input: CreateCustomerInput, now: string): Omit<Customer, "companyId" | "createdAt" | "id" | "updatedAt" | "status"> {
  const openingBalance = input.openingBalance ?? 0;
  return { billingAddress: input.billingAddress ?? null, code: input.code, contactName: input.contactName ?? null, defaultPriceTier: input.defaultPriceTier, deliveryAddress: input.deliveryAddress ?? null, email: input.email ?? null, name: input.name, note: input.note ?? null, openingBalance, openingBalanceAt: input.openingBalanceAt ?? now, openingBalanceExcl: deriveOpeningBalanceExcl(openingBalance), outstandingBalance: openingBalance, outstandingBalanceExcl: deriveOpeningBalanceExcl(openingBalance), phone: input.phone ?? null, physicalAddress: input.physicalAddress ?? null, remittanceAddress: input.remittanceAddress ?? null, terms: input.terms ?? null, tradingName: input.tradingName ?? null, vatNumber: input.vatNumber ?? null };
}

function buildGrvFilter(filters: GrvFilters): Filter<GrvDocumentRecord> {
  const query: Filter<GrvDocumentRecord> = {
    ...(filters.status && filters.status !== "all" ? { status: filters.status } : {}),
    ...(filters.supplierId ? { supplierId: filters.supplierId } : {})
  };

  if (filters.search) {
    const search = new RegExp(escapeRegExp(filters.search), "i");
    query.$or = [
      { grvNumber: search },
      { supplierName: search },
      { supplierReference: search }
    ];
  }

  return query;
}

function buildSalesDocumentFilter<
  T extends { customerId: string; customerName: string; customerReference: string }
>(filters: SalesDocumentFilters, numberKey: keyof T): Filter<T> {
  const customerFilter = filters.customerId ? { customerId: filters.customerId } : {};

  if (filters.search) {
    const search = new RegExp(escapeRegExp(filters.search), "i");
    return {
      ...customerFilter,
      $or: [
        { [numberKey]: search },
        { customerName: search },
        { customerReference: search }
      ]
    } as Filter<T>;
  }

  return customerFilter as Filter<T>;
}

function paginateCursor<T>(cursor: FindCursor<T>, filters: { limit?: number; offset?: number }): FindCursor<T> {
  if (filters.offset) {
    cursor.skip(filters.offset);
  }

  if (filters.limit) {
    cursor.limit(filters.limit);
  }

  return cursor;
}

function paginate<T>(items: T[], filters: { limit?: number; offset?: number }): T[] {
  const offset = filters.offset ?? 0;
  return filters.limit ? items.slice(offset, offset + filters.limit) : items.slice(offset);
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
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
