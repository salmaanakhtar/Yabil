import { beforeEach, describe, expect, it } from "vitest";

import { createInMemoryStockRepositoryBundle } from "./adapters/in-memory-stock-repositories.js";
import { buildServer } from "./app.js";
import { createTestAuthService } from "./test-auth-service.js";

describe("stock API", () => {
  let server = buildServer({
    allowLegacyContextHeaders: true,
    allowedOrigins: [],
    authService: createTestAuthService(),
    repositories: createInMemoryStockRepositoryBundle()
  });

  beforeEach(async () => {
    await server.close();
    server = buildServer({
      allowLegacyContextHeaders: true,
      allowedOrigins: [],
      authService: createTestAuthService(),
      repositories: createInMemoryStockRepositoryBundle()
    });
  });

  it("rejects mutating routes for standard users", async () => {
    const response = await server.inject({
      headers: {
        "x-company-id": "company-a",
        "x-user-role": "standard_user"
      },
      method: "POST",
      payload: {
        code: "BEV",
        name: "Beverages"
      },
      url: "/api/v1/departments"
    });

    expect(response.statusCode).toBe(403);
  });

  it("supports an admin stock setup flow", async () => {
    const headers = {
      "x-company-id": "company-a",
      "x-user-role": "admin"
    };

    const departmentResponse = await server.inject({
      headers,
      method: "POST",
      payload: {
        code: "BEV",
        name: "Beverages"
      },
      url: "/api/v1/departments"
    });

    expect(departmentResponse.statusCode).toBe(200);
    const department = departmentResponse.json();

    const parentItemResponse = await server.inject({
      headers,
      method: "POST",
      payload: {
        departmentId: department.id,
        itemName: "Cola"
      },
      url: "/api/v1/parent-items"
    });

    expect(parentItemResponse.statusCode).toBe(200);
    const parentItem = parentItemResponse.json();

    const skuResponse = await server.inject({
      headers,
      method: "POST",
      payload: {
        barcode: "600100000010",
        description: "Cola Strawberry 12x100ml",
        lastCost: 8.5,
        packaging: {
          baseUom: "ml",
          conversionFactor: 1200,
          packLabel: "12x100ml"
        },
        parentItemId: parentItem.id,
        pricesIncl: {
          p1: 10,
          p2: 11,
          p3: 12,
          p4: 13,
          p5: 14
        },
        stockCode: "COLA-STR-12X100",
        supplierReference: "SUP-1",
        variantAttributes: [
          { name: "flavour", value: "Strawberry" }
        ]
      },
      url: "/api/v1/stock-skus"
    });

    expect(skuResponse.statusCode).toBe(200);
    const sku = skuResponse.json();
    expect(sku.prices.p1.excl).toBe(8.7);

    const openingBalanceResponse = await server.inject({
      headers,
      method: "POST",
      payload: {
        occurredAt: "2026-06-29T09:00:00.000Z",
        quantity: 5,
        unitCost: 8.5
      },
      url: `/api/v1/stock-skus/${sku.id}/opening-balance`
    });

    expect(openingBalanceResponse.statusCode).toBe(200);
    expect(openingBalanceResponse.json().currentOnHand).toBe(5);

    const listResponse = await server.inject({
      headers,
      method: "GET",
      url: "/api/v1/stock-skus?sortBy=stockCode&status=active"
    });

    expect(listResponse.statusCode).toBe(200);
    expect(listResponse.json()).toHaveLength(1);
    expect(listResponse.json()[0].currentOnHand).toBe(5);

    const historyResponse = await server.inject({
      headers,
      method: "GET",
      url: `/api/v1/stock-skus/${sku.id}/history-summary`
    });

    expect(historyResponse.statusCode).toBe(200);
    expect(historyResponse.json().currentOnHand).toBe(5);
  });
});
