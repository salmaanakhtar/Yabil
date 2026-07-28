import { buildPriceBookFromInclusivePrices, type StockRepositoryBundle } from "@yabil/domain";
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

export function createInMemoryStockRepositoryBundle(): StockRepositoryBundle {
  const departments = new Map<string, Department[]>();
  const parentItems = new Map<string, ParentItem[]>();
  const stockSkus = new Map<string, StockSku[]>();
  const stockTransactions = new Map<string, StockTransaction[]>();
  const suppliers = new Map<string, Supplier[]>();
  const grvs = new Map<string, GrvDocument[]>();
  const grvCounters = new Map<string, number>();
  const customers = new Map<string, Customer[]>();
  const salesOrders = new Map<string, SalesOrderDocument[]>();
  const invoices = new Map<string, InvoiceDocument[]>();
  const creditNotes = new Map<string, CreditNoteDocument[]>();
  const accountPayments = new Map<string, AccountPayment[]>();
  const auditLogs = new Map<string, AuditLogEntry[]>();
  const salesDocumentCounters = new Map<string, number>();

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

        const transactions = ensureBucket(stockTransactions, companyId)
          .filter((entry) => entry.skuId === skuId)
          .sort((left, right) => left.occurredAt.localeCompare(right.occurredAt));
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
              lastCost: sku.lastCost,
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
      async create(companyId: string, entry: Omit<StockTransaction, "id">) {
        const next: StockTransaction = {
          ...entry,
          id: crypto.randomUUID()
        };

        ensureBucket(stockTransactions, companyId).push(next);
        return next;
      },
      async listForSku(companyId: string, skuId: string) {
        return ensureBucket(stockTransactions, companyId).filter((entry) => entry.skuId === skuId);
      },
      async listForReference(companyId: string, referenceId: string) {
        return ensureBucket(stockTransactions, companyId).filter(
          (entry) => entry.referenceId === referenceId
        );
      },
      async reverseForReference(companyId: string, referenceId: string) {
        const bucket = ensureBucket(stockTransactions, companyId);
        for (let index = 0; index < bucket.length; index += 1) {
          const entry = bucket[index];
          if (entry?.referenceId === referenceId && entry.status !== "reversed") {
            bucket[index] = { ...entry, status: "reversed" };
          }
        }
      }
    },
    suppliers: {
      async create(companyId: string, input: CreateSupplierInput) {
        const now = new Date().toISOString();
        const supplier: Supplier = { ...emptySupplierProfile(input, now), companyId, createdAt: now, id: crypto.randomUUID(), updatedAt: now };
        ensureBucket(suppliers, companyId).push(supplier);
        return supplier;
      },
      async getById(companyId: string, supplierId: string) {
        return ensureBucket(suppliers, companyId).find((supplier) => supplier.id === supplierId) ?? null;
      },
      async isCodeTaken(companyId: string, code: string, excludeSupplierId?: string) {
        return ensureBucket(suppliers, companyId).some(
          (supplier) => supplier.code === code && supplier.id !== excludeSupplierId
        );
      },
      async list(companyId: string) {
        return [...ensureBucket(suppliers, companyId)].sort((left, right) => left.name.localeCompare(right.name));
      },
      async update(companyId: string, supplierId: string, input: UpdateSupplierInput) {
        const bucket = ensureBucket(suppliers, companyId);
        const index = bucket.findIndex((supplier) => supplier.id === supplierId);
        const current = bucket[index];
        if (!current) return null;
        const next = { ...current, ...input, updatedAt: new Date().toISOString() };
        bucket[index] = next;
        return next;
      }
    },
    grvs: {
      async create(companyId: string, document: Omit<GrvDocument, "id">) {
        const next: GrvDocument = { ...document, id: crypto.randomUUID() };
        ensureBucket(grvs, companyId).push(next);
        return next;
      },
      async getById(companyId: string, grvId: string) {
        return ensureBucket(grvs, companyId).find((grv) => grv.id === grvId) ?? null;
      },
      async list(companyId: string, filters: GrvFilters) {
        return ensureBucket(grvs, companyId)
          .filter((grv) => {
            if (filters.status && filters.status !== "all" && grv.status !== filters.status) return false;
            if (filters.supplierId && grv.supplierId !== filters.supplierId) return false;
            if (filters.search) {
              const search = filters.search.toLowerCase();
              return [grv.grvNumber, grv.supplierName, grv.supplierReference].some((value) => value.toLowerCase().includes(search));
            }
            return true;
          })
          .sort((left, right) => right.receivedAt.localeCompare(left.receivedAt));
      },
      async nextNumber(companyId: string) {
        const next = (grvCounters.get(companyId) ?? 0) + 1;
        grvCounters.set(companyId, next);
        return `GRV-${String(next).padStart(6, "0")}`;
      },
      async update(companyId: string, grvId: string, document: GrvDocument) {
        const bucket = ensureBucket(grvs, companyId);
        const index = bucket.findIndex((grv) => grv.id === grvId);
        if (index < 0) return null;
        bucket[index] = document;
        return document;
      }
    },
    customers: {
      async create(companyId: string, input: CreateCustomerInput) {
        const now = new Date().toISOString();
        const customer: Customer = { ...emptyCustomerProfile(input, now), companyId, createdAt: now, id: crypto.randomUUID(), status: "active", updatedAt: now };
        ensureBucket(customers, companyId).push(customer);
        return customer;
      },
      async getById(companyId: string, customerId: string) { return ensureBucket(customers, companyId).find((customer) => customer.id === customerId) ?? null; },
      async isCodeTaken(companyId: string, code: string, excludeCustomerId?: string) { return ensureBucket(customers, companyId).some((customer) => customer.code === code && customer.id !== excludeCustomerId); },
      async isNameTaken(companyId: string, name: string, excludeCustomerId?: string) { return ensureBucket(customers, companyId).some((customer) => customer.name === name && customer.id !== excludeCustomerId); },
      async list(companyId: string) { return [...ensureBucket(customers, companyId)].sort((left, right) => left.name.localeCompare(right.name)); },
      async update(companyId: string, customerId: string, input: UpdateCustomerInput | Pick<Customer, "outstandingBalance" | "outstandingBalanceExcl">) {
        const bucket = ensureBucket(customers, companyId); const index = bucket.findIndex((customer) => customer.id === customerId); const current = bucket[index];
        if (!current) return null; const next = { ...current, ...input, updatedAt: new Date().toISOString() } as Customer; bucket[index] = next; return next;
      }
    },
    salesOrders: {
      async create(companyId: string, document: Omit<SalesOrderDocument, "id">) { const next: SalesOrderDocument = { ...document, id: crypto.randomUUID() }; ensureBucket(salesOrders, companyId).push(next); return next; },
      async delete(companyId: string, salesOrderId: string) { const bucket = ensureBucket(salesOrders, companyId); const index = bucket.findIndex((document) => document.id === salesOrderId); if (index >= 0) bucket.splice(index, 1); },
      async getById(companyId: string, salesOrderId: string) { return ensureBucket(salesOrders, companyId).find((document) => document.id === salesOrderId) ?? null; },
      async list(companyId: string, filters: SalesDocumentFilters) { return filterDocuments(ensureBucket(salesOrders, companyId), filters, "salesOrderNumber"); },
      async update(companyId: string, salesOrderId: string, document: SalesOrderDocument) { const bucket = ensureBucket(salesOrders, companyId); const index = bucket.findIndex((item) => item.id === salesOrderId); if (index < 0) return null; bucket[index] = document; return document; }
    },
    invoices: {
      async create(companyId: string, document: Omit<InvoiceDocument, "id">) { const next: InvoiceDocument = { ...document, id: crypto.randomUUID() }; ensureBucket(invoices, companyId).push(next); return next; },
      async delete(companyId: string, invoiceId: string) { const bucket = ensureBucket(invoices, companyId); const index = bucket.findIndex((document) => document.id === invoiceId); if (index >= 0) bucket.splice(index, 1); },
      async getById(companyId: string, invoiceId: string) { return ensureBucket(invoices, companyId).find((document) => document.id === invoiceId) ?? null; },
      async list(companyId: string, filters: SalesDocumentFilters) { return filterDocuments(ensureBucket(invoices, companyId), filters, "invoiceNumber"); }
    },
    creditNotes: {
      async create(companyId: string, document: Omit<CreditNoteDocument, "id">) { const next: CreditNoteDocument = { ...document, id: crypto.randomUUID() }; ensureBucket(creditNotes, companyId).push(next); return next; },
      async delete(companyId: string, creditNoteId: string) { const bucket = ensureBucket(creditNotes, companyId); const index = bucket.findIndex((document) => document.id === creditNoteId); if (index >= 0) bucket.splice(index, 1); },
      async listForInvoice(companyId: string, invoiceId: string) { return ensureBucket(creditNotes, companyId).filter((document) => document.invoiceId === invoiceId); },
      async listForCustomer(companyId: string, customerId: string) { return ensureBucket(creditNotes, companyId).filter((document) => document.customerId === customerId); }
    },
    accountPayments: {
      async create(companyId: string, payment: Omit<AccountPayment, "id">) { const next = { ...payment, allocations: payment.allocations ?? [], id: crypto.randomUUID() }; ensureBucket(accountPayments, companyId).push(next); return next; },
      async getById(companyId: string, paymentId: string) { return ensureBucket(accountPayments, companyId).find((payment) => payment.id === paymentId) ?? null; },
      async listForParty(companyId: string, partyType: "customer" | "supplier", partyId: string) { return ensureBucket(accountPayments, companyId).filter((payment) => payment.partyType === partyType && payment.partyId === partyId).sort((left, right) => right.occurredAt.localeCompare(left.occurredAt)); },
      async void(companyId: string, paymentId: string, input: Pick<AccountPayment, "voidedAt" | "voidedByUserId" | "voidReason">) { const bucket = ensureBucket(accountPayments, companyId); const index = bucket.findIndex((payment) => payment.id === paymentId); const current = bucket[index]; if (!current) return null; const next = { ...current, ...input, status: "voided" as const }; bucket[index] = next; return next; }
      ,async replaceAllocations(companyId: string, paymentId: string, allocations: AccountPayment["allocations"]) { const bucket = ensureBucket(accountPayments, companyId); const index = bucket.findIndex((payment) => payment.id === paymentId); const current = bucket[index]; if (!current) return null; const next = { ...current, allocations }; bucket[index] = next; return next; }
    },
    auditLogs: {
      async create(companyId: string, entry: Omit<AuditLogEntry, "id">) { const next: AuditLogEntry = { ...entry, id: crypto.randomUUID() }; ensureBucket(auditLogs, companyId).push(next); return next; },
      async list(companyId: string, limit: number) { return [...ensureBucket(auditLogs, companyId)].sort((left, right) => right.occurredAt.localeCompare(left.occurredAt)).slice(0, limit); }
    },
    salesDocumentNumbers: {
      async nextNumber(companyId: string, prefix: "SO" | "INV" | "CN") { const next = (salesDocumentCounters.get(companyId) ?? 0) + 1; salesDocumentCounters.set(companyId, next); return `${prefix}-${String(next).padStart(6, "0")}`; }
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

function filterDocuments<T extends { customerId: string; customerName: string; customerReference: string; orderDate: string }>(documents: T[], filters: SalesDocumentFilters, numberKey: keyof T): T[] {
  return documents.filter((document) => {
    if (filters.customerId && document.customerId !== filters.customerId) return false;
    if (!filters.search) return true;
    const search = filters.search.toLowerCase();
    return [String(document[numberKey]), document.customerName, document.customerReference].some((value) => value.toLowerCase().includes(search));
  }).sort((left, right) => right.orderDate.localeCompare(left.orderDate));
}
