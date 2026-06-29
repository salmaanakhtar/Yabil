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
} from "./types.js";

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
  createOpeningBalance(
    companyId: string,
    entry: Omit<OpeningBalanceEntry, "id">
  ): Promise<OpeningBalanceEntry>;
  listForSku(companyId: string, skuId: string): Promise<OpeningBalanceEntry[]>;
}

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
}
