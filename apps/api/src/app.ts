import {
  authSessionResponseSchema,
  loginInputSchema,
  loginResponseSchema,
  logoutResponseSchema,
  refreshSessionInputSchema,
  refreshSessionResponseSchema,
  selectCompanyInputSchema,
  selectCompanyResponseSchema,
  createDepartmentInputSchema,
  createParentItemInputSchema,
  createStockSkuInputSchema,
  openingBalanceInputSchema,
  stockMasterFiltersSchema,
  updateParentItemInputSchema,
  updateStockSkuInputSchema
} from "@yabil/contracts";
import {
  ForbiddenError,
  StockCatalogService,
  type CreateStockSkuInput,
  type OpeningBalanceInput,
  type StockMasterFilters,
  type StockRepositoryBundle,
  type UpdateParentItemInput,
  type UpdateStockSkuInput
} from "@yabil/domain";
import cors from "@fastify/cors";
import Fastify, { type FastifyInstance, type FastifyReply, type FastifyRequest } from "fastify";

import {
  requireAuthenticatedRequest,
  resolveCompanyRequestContext,
  resolveRequestAuth
} from "./auth-context.js";
import type { AuthService } from "./auth-service.js";
import { normalizeError } from "./http-error.js";

interface BuildServerOptions {
  allowLegacyContextHeaders: boolean;
  allowedOrigins: string[];
  authService: AuthService;
  repositories: StockRepositoryBundle;
}

export function buildServer({
  allowLegacyContextHeaders,
  allowedOrigins,
  authService,
  repositories
}: BuildServerOptions): FastifyInstance {
  const server = Fastify({
    logger: true
  });
  const stockService = new StockCatalogService(repositories);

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

  server.setErrorHandler((error, _request, reply) => {
    const normalized = normalizeError(error);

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

  server.post("/api/v1/session/login", async (request) => {
    const body = loginInputSchema.parse(request.body);
    return loginResponseSchema.parse(await authService.login(body));
  });

  server.post("/api/v1/session/refresh", async (request) => {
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
    ensureAdmin(request);
    const body = createDepartmentInputSchema.parse(request.body);

    return stockService.createDepartment(request.context.companyId, body);
  });

  server.get("/api/v1/parent-items", async (request) => {
    return stockService.listParentItems(request.context.companyId);
  });

  server.post("/api/v1/parent-items", async (request) => {
    ensureAdmin(request);
    const body = createParentItemInputSchema.parse(request.body);

    return stockService.createParentItem(request.context.companyId, body);
  });

  server.patch<{
    Params: { parentItemId: string };
  }>("/api/v1/parent-items/:parentItemId", async (request) => {
    ensureAdmin(request);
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
    ensureAdmin(request);
    const body = compactObject(createStockSkuInputSchema.parse(request.body)) as CreateStockSkuInput;

    return stockService.createStockSku(request.context.companyId, body);
  });

  server.patch<{
    Params: { skuId: string };
  }>("/api/v1/stock-skus/:skuId", async (request) => {
    ensureAdmin(request);
    const body = compactObject(updateStockSkuInputSchema.parse(request.body)) as UpdateStockSkuInput;

    return stockService.updateStockSku(request.context.companyId, request.params.skuId, body);
  });

  server.post<{
    Params: { skuId: string };
  }>("/api/v1/stock-skus/:skuId/opening-balance", async (request) => {
    ensureAdmin(request);
    const body = compactObject(openingBalanceInputSchema.parse(request.body)) as OpeningBalanceInput;

    return stockService.recordOpeningBalance(
      request.context.companyId,
      request.params.skuId,
      body
    );
  });

  server.post<{
    Params: { skuId: string };
  }>("/api/v1/stock-skus/:skuId/deactivate", async (request) => {
    ensureAdmin(request);
    return stockService.deactivateStockSku(request.context.companyId, request.params.skuId);
  });

  server.get<{
    Params: { skuId: string };
  }>("/api/v1/stock-skus/:skuId/history-summary", async (request) => {
    return stockService.getHistorySummary(request.context.companyId, request.params.skuId);
  });

  return server;
}

function ensureAdmin(request: FastifyRequest): asserts request is FastifyRequest & {
  context: { companyId: string; role: "admin" };
} {
  if (request.context.role !== "admin") {
    throw new ForbiddenError("Only admin users may perform this action.");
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
  return url.startsWith("/api/v1/") && !isSessionRoute(url);
}

function isSessionRoute(url: string): boolean {
  return url.startsWith("/api/v1/session/");
}

function isPublicRoute(url: string): boolean {
  return (
    url === "/api/health" ||
    url === "/health" ||
    url === "/api/v1/session/login" ||
    url === "/api/v1/session/refresh"
  );
}
