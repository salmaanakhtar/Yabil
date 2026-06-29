import {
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
import Fastify, { type FastifyInstance, type FastifyReply, type FastifyRequest } from "fastify";

import { resolveRequestContext } from "./auth-context.js";
import { normalizeError } from "./http-error.js";

interface BuildServerOptions {
  repositories: StockRepositoryBundle;
}

export function buildServer({ repositories }: BuildServerOptions): FastifyInstance {
  const server = Fastify({
    logger: true
  });
  const stockService = new StockCatalogService(repositories);

  server.decorateRequest("context", undefined as unknown as FastifyRequest["context"]);

  server.addHook("onRequest", async (request) => {
    if (request.url === "/health") {
      return;
    }

    request.context = resolveRequestContext(request);
  });

  server.setErrorHandler((error, _request, reply) => {
    const normalized = normalizeError(error);

    reply.status(normalized.statusCode).send({
      error: normalized.code,
      message: normalized.message
    });
  });

  server.get("/health", async () => ({
    status: "ok"
  }));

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
