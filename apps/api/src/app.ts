import {
  authSessionResponseSchema,
  auditLogEntrySchema,
  auditLogQuerySchema,
  bootstrapSetupInputSchema,
  bootstrapSetupResponseSchema,
  grvReceiptInputSchema,
  invoiceIssueInputSchema,
  loginInputSchema,
  loginResponseSchema,
  logoutResponseSchema,
  refreshSessionInputSchema,
  refreshSessionResponseSchema,
  selectCompanyInputSchema,
  selectCompanyResponseSchema,
  setupStatusSchema,
  createDepartmentInputSchema,
  createGrvInputSchema,
  createParentItemInputSchema,
  createSupplierInputSchema,
  createStockSkuInputSchema,
  openingBalanceInputSchema,
  stockMasterFiltersSchema,
  grvFiltersSchema,
  updateSupplierInputSchema,
  updateParentItemInputSchema,
  updateStockSkuInputSchema
  ,accountFinancialReportSchema
  ,accountPaymentSchema
  ,createAccountPaymentInputSchema
  ,replacePaymentAllocationsInputSchema
  ,settlementDocumentBalanceSchema
  ,financialPeriodQuerySchema
  ,voidAccountPaymentInputSchema
  ,createCustomerInputSchema
  ,createSalesOrderInputSchema
  ,createCreditNoteInputSchema
  ,creditNoteSchema
  ,customerSchema
  ,invoiceFiltersSchema
  ,invoiceSchema
  ,salesOrderFiltersSchema
  ,salesOrderSchema
  ,updateCustomerInputSchema
  ,operationalReportQuerySchema
  ,operationalReportSchema
} from "@yabil/contracts";
import {
  ForbiddenError,
  hasStockPermission,
  type StockPermission,
  type GrvReceiptInput,
  type InvoiceIssueInput,
  StockCatalogService,
  AccountReportingService,
  OperationalReportingService,
  type CreateStockSkuInput,
  type OpeningBalanceInput,
  type StockMasterFilters,
  type StockRepositoryBundle,
  type UpdateParentItemInput,
  type UpdateStockSkuInput
  ,type AccountFinancialPeriod
  ,type CreateAccountPaymentInput
  ,type CreateCreditNoteInput
} from "@yabil/domain";
import {
  SalesService,
  type CreateCustomerInput,
  type CreateSalesOrderInput,
  type SalesDocumentFilters,
  type UpdateCustomerInput
} from "@yabil/domain";
import {
  GrvService,
  type CreateGrvInput,
  type CreateSupplierInput,
  type GrvFilters,
  type UpdateGrvInput,
  type UpdateSupplierInput
} from "@yabil/domain";
import cors from "@fastify/cors";
import helmet from "@fastify/helmet";
import rateLimit from "@fastify/rate-limit";
import Fastify, { type FastifyInstance, type FastifyReply, type FastifyRequest } from "fastify";

import {
  requireAuthenticatedRequest,
  resolveCompanyRequestContext,
  resolveRequestAuth
} from "./auth-context.js";
import type { AuthService } from "./auth-service.js";
import { normalizeError } from "./http-error.js";
import type { PlatformSetupService } from "./platform-setup-service.js";

interface BuildServerOptions {
  allowLegacyContextHeaders: boolean;
  allowedOrigins: string[];
  authService: AuthService;
  repositories: StockRepositoryBundle;
  setupService: PlatformSetupService;
}

export function buildServer({
  allowLegacyContextHeaders,
  allowedOrigins,
  authService,
  repositories,
  setupService
}: BuildServerOptions): FastifyInstance {
  const server = Fastify({
    logger: true,
    trustProxy: true
  });
  const stockService = new StockCatalogService(repositories);
  const grvService = new GrvService(repositories);
  const salesService = new SalesService(repositories);
  const accountReportingService = new AccountReportingService(repositories);
  const operationalReportingService = new OperationalReportingService(repositories);

  server.decorateRequest("auth", null as unknown as FastifyRequest["auth"]);
  server.decorateRequest("context", undefined as unknown as FastifyRequest["context"]);
  void server.register(cors, {
    origin(origin, callback) {
      if (isAllowedOrigin(origin, allowedOrigins)) {
        callback(null, true);
        return;
      }

      callback(new Error("Origin is not allowed by Yabil API CORS policy."), false);
    }
  });
  void server.register(helmet, { contentSecurityPolicy: false });
  void server.register(rateLimit, {
    max: 240,
    timeWindow: "1 minute"
  });

  server.addHook("onRequest", async (request) => {
    if (isPublicRoute(request.url)) {
      return;
    }

    request.auth = await resolveRequestAuth(request, {
      allowLegacyContextHeaders,
      authService
    });

    if (isAuthenticatedRoute(request.url)) {
      requireAuthenticatedRequest(request);
    }

    if (isCompanyScopedRoute(request.url)) {
      request.context = resolveCompanyRequestContext(request);
    }
  });

  server.setErrorHandler((error, request, reply) => {
    const normalized = normalizeError(error);

    if (normalized.statusCode >= 500) {
      request.log.error(error);
    }

    reply.status(normalized.statusCode).send({
      error: normalized.code,
      message: normalized.message
    });
  });

  const healthHandler = async () => ({
    status: "ok"
  });

  server.get("/health", healthHandler);
  server.get("/api/health", healthHandler);
  server.get("/api/v1/setup/status", async () => {
    return setupStatusSchema.parse(await setupService.getStatus());
  });
  server.post("/api/v1/setup/bootstrap", async (request) => {
    const body = bootstrapSetupInputSchema.parse(request.body);
    const bootstrap = await setupService.bootstrap(body);
    const loginResult = await authService.login({
      password: body.adminPassword,
      username: body.adminUsername
    });

    return bootstrapSetupResponseSchema.parse({
      ...loginResult,
      bootstrap: {
        companyId: bootstrap.company.id,
        companyName: bootstrap.company.name,
        databaseName: bootstrap.company.databaseName
      }
    });
  });

  server.post("/api/v1/session/login", { config: { rateLimit: { max: 10, timeWindow: "1 minute" } } }, async (request) => {
    const body = loginInputSchema.parse(request.body);
    return loginResponseSchema.parse(await authService.login(body));
  });

  server.post("/api/v1/session/refresh", { config: { rateLimit: { max: 30, timeWindow: "1 minute" } } }, async (request) => {
    const body = refreshSessionInputSchema.parse(request.body);
    return refreshSessionResponseSchema.parse(await authService.refresh(body.refreshToken));
  });

  server.get("/api/v1/session/current", async (request) => {
    requireAuthenticatedRequest(request);

    return authSessionResponseSchema.parse({
      session: await authService.getSession(request.auth.sessionId, request.auth.userId)
    });
  });

  server.post("/api/v1/session/select-company", async (request) => {
    requireAuthenticatedRequest(request);
    const body = selectCompanyInputSchema.parse(request.body);

    return selectCompanyResponseSchema.parse(
      await authService.selectCompany({
        companyId: body.companyId,
        sessionId: request.auth.sessionId,
        userId: request.auth.userId
      })
    );
  });

  server.post("/api/v1/session/logout", async (request) => {
    requireAuthenticatedRequest(request);
    await authService.logout(request.auth.sessionId, request.auth.userId);
    return logoutResponseSchema.parse({
      success: true
    });
  });

  server.get("/api/v1/departments", async (request) => {
    return stockService.listDepartments(request.context.companyId);
  });

  server.post("/api/v1/departments", async (request) => {
    ensureStockPermission(request, "manage_departments");
    const body = createDepartmentInputSchema.parse(request.body);

    return stockService.createDepartment(request.context.companyId, body);
  });

  server.get("/api/v1/parent-items", async (request) => {
    return stockService.listParentItems(request.context.companyId);
  });

  server.get("/api/v1/suppliers", async (request) => {
    ensureStockPermission(request, "view_financials");
    return grvService.listSuppliers(request.context.companyId);
  });

  server.post("/api/v1/suppliers", async (request) => {
    ensureStockPermission(request, "manage_suppliers");
    const body = createSupplierInputSchema.parse(request.body) as CreateSupplierInput;
    return grvService.createSupplier(request.context.companyId, body);
  });

  server.patch<{ Params: { supplierId: string } }>("/api/v1/suppliers/:supplierId", async (request) => {
    ensureStockPermission(request, "manage_suppliers");
    const body = compactObject(updateSupplierInputSchema.parse(request.body)) as UpdateSupplierInput;
    return grvService.updateSupplier(request.context.companyId, request.params.supplierId, body);
  });

  server.get<{ Params: { supplierId: string } }>("/api/v1/suppliers/:supplierId/financials", async (request) => {
    ensureStockPermission(request, "view_financials");
    const period = compactObject(financialPeriodQuerySchema.parse(request.query)) as AccountFinancialPeriod;
    return accountFinancialReportSchema.parse(await accountReportingService.getReport(request.context.companyId, "supplier", request.params.supplierId, period));
  });

  server.get<{ Params: { supplierId: string } }>("/api/v1/suppliers/:supplierId/payments", async (request) => {
    ensureStockPermission(request, "view_financials");
    const payments = await repositories.accountPayments.listForParty(request.context.companyId, "supplier", request.params.supplierId);
    return payments.map((payment) => accountPaymentSchema.parse(payment));
  });
  server.addHook("onResponse", async (request, reply) => {
    if (!["POST", "PATCH", "PUT", "DELETE"].includes(request.method) || reply.statusCode >= 400 || !request.auth?.userId || !request.context) return;
    try {
      await repositories.auditLogs.create(request.context.companyId, {
        action: request.method,
        companyId: request.context.companyId,
        occurredAt: new Date().toISOString(),
        outcome: "succeeded",
        requestPath: request.url.split("?")[0] ?? request.url,
        userId: request.auth.userId
      });
    } catch (error) {
      request.log.error(error, "Audit record could not be persisted after a successful mutation.");
    }
  });
  server.get<{ Params: { supplierId: string } }>("/api/v1/suppliers/:supplierId/settlement-documents", async (request) => {
    ensureStockPermission(request, "view_financials");
    return (await accountReportingService.getSettlementDocuments(request.context.companyId, "supplier", request.params.supplierId)).map((document) => settlementDocumentBalanceSchema.parse(document));
  });

  server.post<{ Params: { supplierId: string } }>("/api/v1/suppliers/:supplierId/payments", async (request) => {
    ensureStockPermission(request, "manage_payments");
    const body = createAccountPaymentInputSchema.parse(request.body) as CreateAccountPaymentInput;
    return accountPaymentSchema.parse(await accountReportingService.createPayment(request.context.companyId, "supplier", request.params.supplierId, body, request.auth!.userId));
  });

  server.post<{ Params: { supplierId: string; paymentId: string } }>("/api/v1/suppliers/:supplierId/payments/:paymentId/void", async (request) => {
    ensureStockPermission(request, "manage_payments");
    const body = voidAccountPaymentInputSchema.parse(request.body);
    return accountPaymentSchema.parse(await accountReportingService.voidPayment(request.context.companyId, "supplier", request.params.supplierId, request.params.paymentId, body.reason, request.auth!.userId));
  });
  server.put<{ Params: { supplierId: string; paymentId: string } }>("/api/v1/suppliers/:supplierId/payments/:paymentId/allocations", async (request) => {
    ensureStockPermission(request, "manage_payments");
    const body = replacePaymentAllocationsInputSchema.parse(request.body);
    return accountPaymentSchema.parse(await accountReportingService.replacePaymentAllocations(request.context.companyId, "supplier", request.params.supplierId, request.params.paymentId, body.allocations));
  });

  server.get("/api/v1/customers", async (request) => {
    ensureStockPermission(request, "view_financials");
    return salesService.listCustomers(request.context.companyId);
  });
  server.post("/api/v1/customers", async (request) => {
    ensureStockPermission(request, "manage_customers");
    const body = createCustomerInputSchema.parse(request.body) as CreateCustomerInput;
    return salesService.createCustomer(request.context.companyId, body);
  });
  server.patch<{ Params: { customerId: string } }>("/api/v1/customers/:customerId", async (request) => {
    ensureStockPermission(request, "manage_customers");
    const body = compactObject(updateCustomerInputSchema.parse(request.body)) as UpdateCustomerInput;
    return salesService.updateCustomer(request.context.companyId, request.params.customerId, body);
  });

  server.get<{ Params: { customerId: string } }>("/api/v1/customers/:customerId/financials", async (request) => {
    ensureStockPermission(request, "view_financials");
    const period = compactObject(financialPeriodQuerySchema.parse(request.query)) as AccountFinancialPeriod;
    return accountFinancialReportSchema.parse(await accountReportingService.getReport(request.context.companyId, "customer", request.params.customerId, period));
  });

  server.get<{ Params: { customerId: string } }>("/api/v1/customers/:customerId/payments", async (request) => {
    ensureStockPermission(request, "view_financials");
    const payments = await repositories.accountPayments.listForParty(request.context.companyId, "customer", request.params.customerId);
    return payments.map((payment) => accountPaymentSchema.parse(payment));
  });
  server.get<{ Params: { customerId: string } }>("/api/v1/customers/:customerId/settlement-documents", async (request) => {
    ensureStockPermission(request, "view_financials");
    return (await accountReportingService.getSettlementDocuments(request.context.companyId, "customer", request.params.customerId)).map((document) => settlementDocumentBalanceSchema.parse(document));
  });

  server.post<{ Params: { customerId: string } }>("/api/v1/customers/:customerId/payments", async (request) => {
    ensureStockPermission(request, "manage_payments");
    const body = createAccountPaymentInputSchema.parse(request.body) as CreateAccountPaymentInput;
    return accountPaymentSchema.parse(await accountReportingService.createPayment(request.context.companyId, "customer", request.params.customerId, body, request.auth!.userId));
  });

  server.post<{ Params: { customerId: string; paymentId: string } }>("/api/v1/customers/:customerId/payments/:paymentId/void", async (request) => {
    ensureStockPermission(request, "manage_payments");
    const body = voidAccountPaymentInputSchema.parse(request.body);
    return accountPaymentSchema.parse(await accountReportingService.voidPayment(request.context.companyId, "customer", request.params.customerId, request.params.paymentId, body.reason, request.auth!.userId));
  });
  server.put<{ Params: { customerId: string; paymentId: string } }>("/api/v1/customers/:customerId/payments/:paymentId/allocations", async (request) => {
    ensureStockPermission(request, "manage_payments");
    const body = replacePaymentAllocationsInputSchema.parse(request.body);
    return accountPaymentSchema.parse(await accountReportingService.replacePaymentAllocations(request.context.companyId, "customer", request.params.customerId, request.params.paymentId, body.allocations));
  });

  server.get("/api/v1/sales-orders", async (request) => {
    ensureStockPermission(request, "view_sales_orders");
    const filters = compactObject(salesOrderFiltersSchema.parse(request.query)) as SalesDocumentFilters;
    return salesService.listSalesOrders(request.context.companyId, filters);
  });
  server.get<{ Params: { salesOrderId: string } }>("/api/v1/sales-orders/:salesOrderId", async (request) => {
    ensureStockPermission(request, "view_sales_orders");
    return salesOrderSchema.parse(await salesService.getSalesOrder(request.context.companyId, request.params.salesOrderId));
  });
  server.post("/api/v1/sales-orders", async (request) => {
    ensureStockPermission(request, "manage_sales_orders");
    const body = createSalesOrderInputSchema.parse(request.body) as CreateSalesOrderInput;
    return salesOrderSchema.parse(await salesService.createSalesOrder(request.context.companyId, body));
  });
  server.patch<{ Params: { salesOrderId: string } }>("/api/v1/sales-orders/:salesOrderId", async (request) => {
    ensureStockPermission(request, "manage_sales_orders");
    const body = createSalesOrderInputSchema.parse(request.body) as CreateSalesOrderInput;
    return salesOrderSchema.parse(await salesService.updateSalesOrder(request.context.companyId, request.params.salesOrderId, body));
  });
  server.post<{ Params: { salesOrderId: string } }>("/api/v1/sales-orders/:salesOrderId/confirm", async (request) => {
    ensureStockPermission(request, "manage_sales_orders");
    return invoiceSchema.parse(await salesService.confirmSalesOrder(request.context.companyId, request.params.salesOrderId));
  });

  server.get("/api/v1/invoices", async (request) => {
    ensureStockPermission(request, "view_invoices");
    const filters = compactObject(invoiceFiltersSchema.parse(request.query)) as SalesDocumentFilters;
    return salesService.listInvoices(request.context.companyId, filters);
  });
  server.get<{ Params: { invoiceId: string } }>("/api/v1/invoices/:invoiceId", async (request) => {
    ensureStockPermission(request, "view_invoices");
    return invoiceSchema.parse(await salesService.getInvoice(request.context.companyId, request.params.invoiceId));
  });
  server.get("/api/v1/reports/operational", async (request) => {
    ensureStockPermission(request, "view_financials");
    const period = operationalReportQuerySchema.parse(request.query);
    return operationalReportSchema.parse(await operationalReportingService.getReport(request.context.companyId, compactObject(period) as AccountFinancialPeriod));
  });
  server.get("/api/v1/audit-log", async (request) => {
    if (request.context.role !== "admin") throw new ForbiddenError("Only administrators can view the audit log.");
    const query = auditLogQuerySchema.parse(request.query);
    return (await repositories.auditLogs.list(request.context.companyId, query.limit ?? 100)).map((entry) => auditLogEntrySchema.parse(entry));
  });
  server.get<{ Params: { invoiceId: string } }>("/api/v1/invoices/:invoiceId/credit-notes", async (request) => {
    ensureStockPermission(request, "view_invoices");
    return (await salesService.listCreditNotes(request.context.companyId, request.params.invoiceId)).map((document) => creditNoteSchema.parse(document));
  });
  server.post<{ Params: { invoiceId: string } }>("/api/v1/invoices/:invoiceId/credit-notes", async (request) => {
    ensureStockPermission(request, "manage_sales_orders");
    const body = createCreditNoteInputSchema.parse(request.body) as CreateCreditNoteInput;
    return creditNoteSchema.parse(await salesService.createCreditNote(request.context.companyId, request.params.invoiceId, body));
  });

  server.get("/api/v1/grvs", async (request) => {
    ensureStockPermission(request, "view_grvs");
    const filters = compactObject(grvFiltersSchema.parse(request.query)) as GrvFilters;
    return grvService.listGrvs(request.context.companyId, filters);
  });

  server.get<{ Params: { grvId: string } }>("/api/v1/grvs/:grvId", async (request) => {
    ensureStockPermission(request, "view_grvs");
    return grvService.getGrv(request.context.companyId, request.params.grvId);
  });

  server.post("/api/v1/grvs", async (request) => {
    ensureStockPermission(request, "manage_grvs");
    const body = createGrvInputSchema.parse(request.body) as CreateGrvInput;
    return grvService.createGrv(request.context.companyId, body);
  });

  server.patch<{ Params: { grvId: string } }>("/api/v1/grvs/:grvId", async (request) => {
    ensureStockPermission(request, "manage_grvs");
    const body = createGrvInputSchema.parse(request.body) as UpdateGrvInput;
    return grvService.updateGrv(request.context.companyId, request.params.grvId, body);
  });

  server.post<{ Params: { grvId: string } }>("/api/v1/grvs/:grvId/void", async (request) => {
    ensureStockPermission(request, "void_grvs");
    return grvService.voidGrv(request.context.companyId, request.params.grvId);
  });

  server.post("/api/v1/parent-items", async (request) => {
    ensureStockPermission(request, "manage_parent_items");
    const body = createParentItemInputSchema.parse(request.body);

    return stockService.createParentItem(request.context.companyId, body);
  });

  server.patch<{
    Params: { parentItemId: string };
  }>("/api/v1/parent-items/:parentItemId", async (request) => {
    ensureStockPermission(request, "manage_parent_items");
    const body = compactObject(updateParentItemInputSchema.parse(request.body)) as UpdateParentItemInput;

    return stockService.updateParentItem(
      request.context.companyId,
      request.params.parentItemId,
      body
    );
  });

  server.get("/api/v1/stock-skus", async (request) => {
    const query = compactObject(stockMasterFiltersSchema.parse(request.query)) as StockMasterFilters;
    return stockService.listStockMasterRows(request.context.companyId, query);
  });

  server.get<{
    Params: { skuId: string };
  }>("/api/v1/stock-skus/:skuId", async (request) => {
    return stockService.getStockSku(request.context.companyId, request.params.skuId);
  });

  server.post("/api/v1/stock-skus", async (request) => {
    ensureStockPermission(request, "manage_skus");
    const body = compactObject(createStockSkuInputSchema.parse(request.body)) as CreateStockSkuInput;

    return stockService.createStockSku(request.context.companyId, body);
  });

  server.patch<{
    Params: { skuId: string };
  }>("/api/v1/stock-skus/:skuId", async (request) => {
    ensureStockPermission(request, "manage_skus");
    const body = compactObject(updateStockSkuInputSchema.parse(request.body)) as UpdateStockSkuInput;

    return stockService.updateStockSku(request.context.companyId, request.params.skuId, body);
  });

  server.post<{
    Params: { skuId: string };
  }>("/api/v1/stock-skus/:skuId/opening-balance", async (request) => {
    ensureStockPermission(request, "record_opening_balances");
    const body = compactObject(openingBalanceInputSchema.parse(request.body)) as OpeningBalanceInput;

    return stockService.recordOpeningBalance(
      request.context.companyId,
      request.params.skuId,
      body
    );
  });

  server.post<{
    Params: { skuId: string };
  }>("/api/v1/stock-skus/:skuId/grv-receipt", async (request) => {
    ensureStockPermission(request, "record_stock_movements");
    const body = compactObject(grvReceiptInputSchema.parse(request.body)) as GrvReceiptInput;

    return stockService.recordGrvReceipt(
      request.context.companyId,
      request.params.skuId,
      body
    );
  });

  server.post<{
    Params: { skuId: string };
  }>("/api/v1/stock-skus/:skuId/invoice-issue", async (request) => {
    ensureStockPermission(request, "record_stock_movements");
    const body = compactObject(invoiceIssueInputSchema.parse(request.body)) as InvoiceIssueInput;

    return stockService.recordInvoiceIssue(
      request.context.companyId,
      request.params.skuId,
      body
    );
  });

  server.post<{
    Params: { skuId: string };
  }>("/api/v1/stock-skus/:skuId/deactivate", async (request) => {
    ensureStockPermission(request, "deactivate_skus");
    return stockService.deactivateStockSku(request.context.companyId, request.params.skuId);
  });

  server.get<{
    Params: { skuId: string };
  }>("/api/v1/stock-skus/:skuId/history-summary", async (request) => {
    return stockService.getHistorySummary(request.context.companyId, request.params.skuId);
  });

  return server;
}

function ensureStockPermission(
  request: FastifyRequest,
  permission: StockPermission
): asserts request is FastifyRequest & {
  context: { companyId: string; role: "admin" | "stock_manager" | "standard_user" };
} {
  if (!hasStockPermission(request.context.role, permission)) {
    throw new ForbiddenError("Your current role does not allow this stock action.");
  }
}

function compactObject<T extends Record<string, unknown>>(value: T): T {
  return Object.fromEntries(
    Object.entries(value).filter(([, entryValue]) => entryValue !== undefined)
  ) as T;
}

function isAllowedOrigin(origin: string | undefined, allowedOrigins: string[]): boolean {
  if (!origin || origin === "null") {
    return true;
  }

  if (origin.startsWith("file://")) {
    return true;
  }

  const normalizedOrigin = origin.toLowerCase();
  const patterns = [
    ...defaultAllowedOriginPatterns,
    ...allowedOrigins.map((entry) => entry.toLowerCase())
  ];

  return patterns.some((pattern) => matchesOriginPattern(normalizedOrigin, pattern));
}

const defaultAllowedOriginPatterns = [
  "http://localhost:*",
  "http://127.0.0.1:*",
  "https://localhost:*",
  "https://127.0.0.1:*"
];

function matchesOriginPattern(origin: string, pattern: string): boolean {
  if (pattern === "*") {
    return true;
  }

  if (pattern.endsWith("*")) {
    return origin.startsWith(pattern.slice(0, -1));
  }

  return origin === pattern;
}

function isAuthenticatedRoute(url: string): boolean {
  return (
    url === "/api/v1/session/current" ||
    url === "/api/v1/session/logout" ||
    url === "/api/v1/session/select-company"
  );
}

function isCompanyScopedRoute(url: string): boolean {
  return url.startsWith("/api/v1/") && !isSessionRoute(url) && !isSetupRoute(url);
}

function isSessionRoute(url: string): boolean {
  return url.startsWith("/api/v1/session/");
}

function isSetupRoute(url: string): boolean {
  return url.startsWith("/api/v1/setup/");
}

function isPublicRoute(url: string): boolean {
  return (
    url === "/api/health" ||
    url === "/health" ||
    url === "/api/v1/setup/bootstrap" ||
    url === "/api/v1/setup/status" ||
    url === "/api/v1/session/login" ||
    url === "/api/v1/session/refresh"
  );
}
