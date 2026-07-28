import type { PRICE_TIER_KEYS } from "./constants.js";

export type EntityStatus = "active" | "inactive";
export type UserRole = "admin" | "standard_user" | "stock_manager";
export type PriceTierKey = (typeof PRICE_TIER_KEYS)[number];
export type StockMasterSortKey = "department" | "description" | "stockCode";
export type StockTransactionType = "credit_note_return" | "grv_receipt" | "invoice_issue" | "opening_balance";
export type StockTransactionStatus = "active" | "reversed";

export interface Department {
  id: string;
  companyId: string;
  code: string;
  createdAt: string;
  name: string;
  status: EntityStatus;
  updatedAt: string;
}

export interface ParentItem {
  id: string;
  companyId: string;
  createdAt: string;
  departmentId: string;
  itemName: string;
  status: EntityStatus;
  updatedAt: string;
}

export interface VariantAttribute {
  name: string;
  value: string;
}

export interface PackagingDefinition {
  baseUom: string;
  conversionFactor: number;
  packLabel: string;
}

export interface PriceValue {
  excl: number;
  incl: number;
}

export type PriceBook = Record<PriceTierKey, PriceValue>;

export interface StockSku {
  id: string;
  barcode: string;
  companyId: string;
  createdAt: string;
  description: string;
  firstPurchasedAt: string | null;
  firstSoldAt: string | null;
  lastCost: number;
  lastPurchasedAt: string | null;
  lastSalePriceExcl?: number | null;
  lastSalePriceIncl?: number | null;
  lastSaleAt?: string | null;
  lastSoldAt: string | null;
  packaging: PackagingDefinition;
  parentItemId: string;
  prices: PriceBook;
  priceBaseline?: PriceBook;
  quantityOnHand: number;
  baseUnitQuantity: number;
  status: EntityStatus;
  stockCode: string;
  supplierId: string | null;
  supplierReference: string | null;
  updatedAt: string;
  variantAttributes: VariantAttribute[];
}

export interface StockTransaction {
  id: string;
  companyId: string;
  createdAt: string;
  note: string | null;
  occurredAt: string;
  quantity: number;
  referenceId: string | null;
  referenceNumber: string | null;
  skuId: string;
  status: StockTransactionStatus;
  type: StockTransactionType;
  unitCost: number | null;
  unitSalePriceExcl?: number | null;
  unitSalePriceIncl?: number | null;
}

export interface Supplier {
  billingAddress: string | null;
  code: string;
  companyId: string;
  contactName: string | null;
  createdAt: string;
  email: string | null;
  id: string;
  name: string;
  note: string | null;
  openingBalance: number;
  openingBalanceAt: string;
  openingBalanceExcl: number;
  outstandingBalance: number;
  outstandingBalanceExcl: number;
  phone: string | null;
  physicalAddress: string | null;
  remittanceAddress: string | null;
  status: EntityStatus;
  tradingName: string | null;
  updatedAt: string;
  vatNumber: string | null;
}

export type GrvStatus = "posted" | "voided";

export interface GrvLine {
  id: string;
  priceUpdatesIncl: Partial<Record<PriceTierKey, number>>;
  quantity: number;
  skuDescription: string;
  skuId: string;
  stockCode: string;
  unitCostExcl: number;
  unitCostIncl: number;
  vatAmount: number;
}

export interface GrvDocument {
  companyId: string;
  createdAt: string;
  grvNumber: string;
  id: string;
  lines: GrvLine[];
  note: string | null;
  receivedAt: string;
  status: GrvStatus;
  subtotalExcl: number;
  supplierId: string;
  supplierName: string;
  supplierReference: string;
  totalIncl: number;
  updatedAt: string;
  vatAmount: number;
  voidedAt: string | null;
}

export interface CreateSupplierInput {
  billingAddress?: string | null;
  code: string;
  contactName?: string | null;
  email?: string | null;
  name: string;
  note?: string | null;
  openingBalance?: number;
  openingBalanceAt?: string;
  phone?: string | null;
  physicalAddress?: string | null;
  remittanceAddress?: string | null;
  tradingName?: string | null;
  vatNumber?: string | null;
}

export interface UpdateSupplierInput {
  billingAddress?: string | null;
  code?: string;
  contactName?: string | null;
  email?: string | null;
  name?: string;
  note?: string | null;
  openingBalance?: number;
  openingBalanceAt?: string;
  /** Derived internally after documents and payments change. */
  openingBalanceExcl?: number;
  outstandingBalance?: number;
  outstandingBalanceExcl?: number;
  phone?: string | null;
  physicalAddress?: string | null;
  remittanceAddress?: string | null;
  status?: EntityStatus;
  tradingName?: string | null;
  vatNumber?: string | null;
}

export interface GrvLineInput {
  priceUpdatesIncl?: Partial<Record<PriceTierKey, number>>;
  quantity: number;
  skuId: string;
  unitCostExcl?: number;
  unitCostIncl?: number;
}

export interface CreateGrvInput {
  lines: GrvLineInput[];
  note?: string | null;
  receivedAt: string;
  supplierId: string;
  supplierReference: string;
}

export type UpdateGrvInput = CreateGrvInput;

export interface GrvFilters {
  limit?: number;
  offset?: number;
  search?: string;
  status?: GrvStatus | "all";
  supplierId?: string;
}

export interface Customer {
  billingAddress: string | null;
  code: string;
  companyId: string;
  contactName: string | null;
  createdAt: string;
  defaultPriceTier: PriceTierKey;
  deliveryAddress: string | null;
  email: string | null;
  id: string;
  name: string;
  note: string | null;
  openingBalance: number;
  openingBalanceAt: string;
  openingBalanceExcl: number;
  outstandingBalance: number;
  outstandingBalanceExcl: number;
  phone: string | null;
  physicalAddress: string | null;
  remittanceAddress: string | null;
  status: EntityStatus;
  terms: string | null;
  tradingName: string | null;
  updatedAt: string;
  vatNumber: string | null;
}

export interface CreateCustomerInput {
  billingAddress?: string | null;
  code: string;
  contactName?: string | null;
  defaultPriceTier: PriceTierKey;
  deliveryAddress?: string | null;
  email?: string | null;
  name: string;
  note?: string | null;
  openingBalance?: number;
  openingBalanceAt?: string;
  phone?: string | null;
  physicalAddress?: string | null;
  remittanceAddress?: string | null;
  terms?: string | null;
  tradingName?: string | null;
  vatNumber?: string | null;
}
export interface UpdateCustomerInput extends Partial<CreateCustomerInput> {
  openingBalanceExcl?: number;
  outstandingBalance?: number;
  outstandingBalanceExcl?: number;
  status?: EntityStatus;
}
export interface SalesLineInput {
  boxCount?: number;
  quantity: number;
  skuId: string;
  unitPriceIncl?: number;
  weightKg?: number;
}
export interface SalesLine extends Required<SalesLineInput> {
  id: string;
  skuDescription: string;
  stockCode: string;
  unitPriceExcl: number;
  uom: string;
  vatAmount: number;
}
export interface SalesDocumentBase {
  companyId: string; createdAt: string; customerBillingAddress: string | null; customerCode: string;
  customerContactName: string | null; customerDeliveryAddress: string | null; customerEmail: string | null;
  customerId: string; customerName: string; customerPhone: string | null; customerReference: string;
  customerTerms: string | null; customerVatNumber: string | null; discountExcl: number; lines: SalesLine[];
  note: string | null; orderDate: string; preparedBy: string; salesRepresentative: string; station: string;
  subtotalExcl: number; totalBoxes: number; totalIncl: number; totalWeightKg: number; updatedAt: string;
  vatAmount: number; warehouseCode: string;
}
export interface SalesOrderDocument extends SalesDocumentBase { id: string; salesOrderNumber: string; }
export interface InvoiceDocument extends SalesDocumentBase { id: string; invoiceNumber: string; issuedAt: string; sourceSalesOrderNumber: string; }
export interface CreditNoteLine extends SalesLine { restock: boolean; sourceSalesLineId: string; }
export interface CreditNoteDocument {
  companyId: string; createdAt: string; creditNoteNumber: string; customerId: string; customerName: string; id: string;
  invoiceId: string; invoiceNumber: string; issuedAt: string; lines: CreditNoteLine[]; note: string | null;
  subtotalExcl: number; totalIncl: number; vatAmount: number;
}
export interface CreateCreditNoteInput { issuedAt: string; lines: Array<{ quantity: number; restock?: boolean; salesLineId: string }>; note?: string | null; }
export interface CreateSalesOrderInput {
  customerId: string;
  customerReference: string;
  discountExcl?: number;
  lines: SalesLineInput[];
  note?: string | null;
  orderDate: string;
  preparedBy?: string;
  salesRepresentative?: string;
}
export type UpdateSalesOrderInput = CreateSalesOrderInput;
export interface SalesDocumentFilters { customerId?: string; limit?: number; offset?: number; search?: string; }

export type AccountPartyType = "customer" | "supplier";
export type PaymentMethod = "bank_transfer" | "card" | "cash" | "cheque" | "other";
export type PaymentStatus = "posted" | "voided";

export interface AuditLogEntry { action: string; companyId: string; id: string; occurredAt: string; outcome: "succeeded"; requestPath: string; userId: string; }

export interface AccountPayment {
  amount: number;
  allocations: AccountPaymentAllocation[];
  companyId: string;
  createdAt: string;
  createdByUserId: string;
  id: string;
  method: PaymentMethod;
  note: string | null;
  occurredAt: string;
  partyCode: string;
  partyId: string;
  partyName: string;
  partyType: AccountPartyType;
  reference: string;
  status: PaymentStatus;
  voidedAt: string | null;
  voidedByUserId: string | null;
  voidReason: string | null;
}

export interface AccountPaymentAllocation { amount: number; documentId: string; documentNumber: string; documentType: "invoice" | "grv"; }

export interface CreateAccountPaymentInput {
  amount: number;
  allocations?: AccountPaymentAllocation[];
  method: PaymentMethod;
  note?: string | null;
  occurredAt: string;
  reference: string;
}

export interface AccountFinancialPeriod {
  from?: string;
  to?: string;
}

export interface AccountFinancialSummary {
  documentCount: number;
  documentTotalExcl: number;
  documentTotalIncl: number;
  outstandingExcl: number;
  outstandingIncl: number;
  paymentCount: number;
  paymentTotal: number;
  periodFrom: string | null;
  periodTo: string | null;
  vatTotal: number;
}

export interface AccountActivity {
  amountExcl: number;
  amountIncl: number;
  occurredAt: string;
  reference: string;
  status: "active" | "voided";
  type: "credit_note" | "document" | "opening_balance" | "payment" | "payment_void";
}

export interface SettlementDocumentBalance {
  allocatedAmount: number; creditAmount: number; documentId: string; documentNumber: string;
  documentType: "invoice" | "grv"; issuedAt: string; outstandingAmount: number; totalAmount: number;
}

export interface AccountFinancialReport {
  activity: AccountActivity[];
  lifetime: AccountFinancialSummary;
  period: AccountFinancialSummary;
}

export type OpeningBalanceEntry = StockTransaction & {
  type: "opening_balance";
  unitCost: number;
};

export interface StockHistorySummary {
  currentOnHand: number;
  firstPurchasedAt: string | null;
  firstSoldAt: string | null;
  lastPurchasedAt: string | null;
  lastSoldAt: string | null;
}

export interface StockMasterRow {
  barcode: string;
  currentOnHand: number;
  departmentId: string;
  departmentName: string;
  description: string;
  itemName: string;
  lastCost: number;
  parentItemId: string;
  prices: PriceBook;
  skuId: string;
  status: EntityStatus;
  stockCode: string;
  supplierReference: string | null;
}

export interface CreateDepartmentInput {
  code: string;
  name: string;
}

export interface CreateParentItemInput {
  departmentId: string;
  itemName: string;
}

export interface UpdateParentItemInput {
  departmentId?: string;
  itemName?: string;
  status?: EntityStatus;
}

export interface CreateStockSkuInput {
  barcode: string;
  description: string;
  lastCost: number;
  packaging: PackagingDefinition;
  parentItemId: string;
  pricesIncl: Record<PriceTierKey, number>;
  stockCode: string;
  supplierId?: string | null;
  supplierReference?: string | null;
  variantAttributes: VariantAttribute[];
}

export interface UpdateStockSkuInput {
  barcode?: string;
  description?: string;
  lastCost?: number;
  packaging?: PackagingDefinition;
  parentItemId?: string;
  pricesIncl?: Record<PriceTierKey, number>;
  status?: EntityStatus;
  stockCode?: string;
  supplierId?: string | null;
  supplierReference?: string | null;
  variantAttributes?: VariantAttribute[];
}

export interface OpeningBalanceInput {
  note?: string | null;
  occurredAt: string;
  quantity: number;
  unitCost: number;
}

export interface GrvReceiptInput {
  note?: string | null;
  occurredAt: string;
  quantity: number;
  referenceId?: string | null;
  referenceNumber?: string | null;
  unitCost: number;
}

export interface InvoiceIssueInput {
  note?: string | null;
  occurredAt: string;
  quantity: number;
  referenceId?: string | null;
  referenceNumber?: string | null;
  unitSalePriceExcl?: number | null;
  unitSalePriceIncl?: number | null;
}

export interface StockMasterFilters {
  departmentId?: string;
  limit?: number;
  offset?: number;
  search?: string;
  sortBy?: StockMasterSortKey;
  status?: EntityStatus | "all";
}
