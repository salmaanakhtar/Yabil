import type {
  AuditLogEntry,
  CreateDepartmentInput,
  AccountPayment,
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
import type {
  CreateSupplierInput,
  GrvDocument,
  GrvFilters,
  Supplier,
  UpdateSupplierInput
} from "./types.js";
import type { CreditNoteDocument, Customer, CreateCustomerInput, InvoiceDocument, SalesDocumentFilters, SalesOrderDocument, UpdateCustomerInput } from "./types.js";

export interface DepartmentRepository {
  create(companyId: string, input: CreateDepartmentInput): Promise<Department>;
  list(companyId: string): Promise<Department[]>;
  getById(companyId: string, departmentId: string): Promise<Department | null>;
}

export interface ParentItemRepository {
  create(companyId: string, input: CreateParentItemInput): Promise<ParentItem>;
  list(companyId: string): Promise<ParentItem[]>;
  getById(companyId: string, parentItemId: string): Promise<ParentItem | null>;
  update(
    companyId: string,
    parentItemId: string,
    input: UpdateParentItemInput
  ): Promise<ParentItem | null>;
}

export interface StockSkuRepository {
  create(companyId: string, input: CreateStockSkuInput): Promise<StockSku>;
  getById(companyId: string, skuId: string): Promise<StockSku | null>;
  list(companyId: string, filters: StockMasterFilters): Promise<StockSku[]>;
  update(companyId: string, skuId: string, input: UpdateStockSkuInput): Promise<StockSku | null>;
  updateSnapshot(companyId: string, sku: StockSku): Promise<StockSku>;
  isBarcodeTaken(companyId: string, barcode: string, excludeSkuId?: string): Promise<boolean>;
  isStockCodeTaken(companyId: string, stockCode: string, excludeSkuId?: string): Promise<boolean>;
}

export interface StockTransactionRepository {
  create(
    companyId: string,
    entry: Omit<StockTransaction, "id">
  ): Promise<StockTransaction>;
  listForSku(companyId: string, skuId: string): Promise<StockTransaction[]>;
  listForReference?(companyId: string, referenceId: string): Promise<StockTransaction[]>;
  reverseForReference?(companyId: string, referenceId: string): Promise<void>;
}

export interface SupplierRepository {
  create(companyId: string, input: CreateSupplierInput): Promise<Supplier>;
  getById(companyId: string, supplierId: string): Promise<Supplier | null>;
  isCodeTaken(companyId: string, code: string, excludeSupplierId?: string): Promise<boolean>;
  list(companyId: string): Promise<Supplier[]>;
  update(companyId: string, supplierId: string, input: UpdateSupplierInput): Promise<Supplier | null>;
}

export interface GrvRepository {
  create(companyId: string, document: Omit<GrvDocument, "id">): Promise<GrvDocument>;
  getById(companyId: string, grvId: string): Promise<GrvDocument | null>;
  list(companyId: string, filters: GrvFilters): Promise<GrvDocument[]>;
  nextNumber(companyId: string): Promise<string>;
  update(companyId: string, grvId: string, document: GrvDocument): Promise<GrvDocument | null>;
}

export interface CustomerRepository {
  create(companyId: string, input: CreateCustomerInput): Promise<Customer>;
  getById(companyId: string, customerId: string): Promise<Customer | null>;
  isCodeTaken(companyId: string, code: string, excludeCustomerId?: string): Promise<boolean>;
  isNameTaken(companyId: string, name: string, excludeCustomerId?: string): Promise<boolean>;
  list(companyId: string): Promise<Customer[]>;
  update(companyId: string, customerId: string, input: UpdateCustomerInput): Promise<Customer | null>;
}
export interface SalesOrderRepository {
  create(companyId: string, document: Omit<SalesOrderDocument, "id">): Promise<SalesOrderDocument>;
  delete(companyId: string, salesOrderId: string): Promise<void>;
  getById(companyId: string, salesOrderId: string): Promise<SalesOrderDocument | null>;
  list(companyId: string, filters: SalesDocumentFilters): Promise<SalesOrderDocument[]>;
  update(companyId: string, salesOrderId: string, document: SalesOrderDocument): Promise<SalesOrderDocument | null>;
}
export interface InvoiceRepository {
  create(companyId: string, document: Omit<InvoiceDocument, "id">): Promise<InvoiceDocument>;
  delete(companyId: string, invoiceId: string): Promise<void>;
  getById(companyId: string, invoiceId: string): Promise<InvoiceDocument | null>;
  list(companyId: string, filters: SalesDocumentFilters): Promise<InvoiceDocument[]>;
}
export interface CreditNoteRepository {
  create(companyId: string, document: Omit<CreditNoteDocument, "id">): Promise<CreditNoteDocument>;
  delete(companyId: string, creditNoteId: string): Promise<void>;
  listForInvoice(companyId: string, invoiceId: string): Promise<CreditNoteDocument[]>;
  listForCustomer(companyId: string, customerId: string): Promise<CreditNoteDocument[]>;
}
export interface AccountPaymentRepository {
  create(companyId: string, payment: Omit<AccountPayment, "id">): Promise<AccountPayment>;
  getById(companyId: string, paymentId: string): Promise<AccountPayment | null>;
  listForParty(companyId: string, partyType: "customer" | "supplier", partyId: string): Promise<AccountPayment[]>;
  void(companyId: string, paymentId: string, input: Pick<AccountPayment, "voidedAt" | "voidedByUserId" | "voidReason">): Promise<AccountPayment | null>;
  replaceAllocations(companyId: string, paymentId: string, allocations: AccountPayment["allocations"]): Promise<AccountPayment | null>;
}
export interface AuditLogRepository {
  create(companyId: string, entry: Omit<AuditLogEntry, "id">): Promise<AuditLogEntry>;
  list(companyId: string, limit: number): Promise<AuditLogEntry[]>;
}
export interface SalesDocumentNumberRepository { nextNumber(companyId: string, prefix: "SO" | "INV" | "CN"): Promise<string>; }

export interface StockReadModelRepository {
  buildStockMasterRows(
    companyId: string,
    filters: StockMasterFilters
  ): Promise<StockMasterRow[]>;
  buildHistorySummary(companyId: string, skuId: string): Promise<StockHistorySummary | null>;
}

export interface StockRepositoryBundle {
  departments: DepartmentRepository;
  parentItems: ParentItemRepository;
  stockReadModels: StockReadModelRepository;
  stockSkus: StockSkuRepository;
  stockTransactions: StockTransactionRepository;
  suppliers: SupplierRepository;
  grvs: GrvRepository;
  customers: CustomerRepository;
  salesOrders: SalesOrderRepository;
  invoices: InvoiceRepository;
  creditNotes: CreditNoteRepository;
  accountPayments: AccountPaymentRepository;
  auditLogs: AuditLogRepository;
  salesDocumentNumbers: SalesDocumentNumberRepository;
}
