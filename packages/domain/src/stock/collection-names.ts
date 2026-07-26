export const PLATFORM_COLLECTIONS = {
  companies: "companies",
  sessions: "sessions",
  tenantConnections: "tenant_connections",
  userCompanies: "user_companies",
  users: "users"
} as const;

export const COMPANY_COLLECTIONS = {
  departments: "departments",
  customers: "customers",
  salesOrders: "sales_orders",
  invoices: "invoices",
  accountPayments: "account_payments",
  salesDocumentCounters: "sales_document_counters",
  grvs: "grvs",
  grvCounters: "grv_counters",
  futureGrvLines: "grv_lines",
  futureInvoiceLines: "invoice_lines",
  parentItems: "parent_items",
  stockSkus: "stock_skus",
  stockTransactions: "stock_transactions",
  suppliers: "suppliers"
} as const;
