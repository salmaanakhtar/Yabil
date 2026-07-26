import { StockCatalogService } from "@yabil/domain";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { MongoClient } from "mongodb";
import { MongoMemoryServer } from "mongodb-memory-server";

import { createInMemoryPlatformRepositoryBundle } from "./adapters/in-memory-platform-repositories.js";
import { buildServer } from "./app.js";
import { createMongoStockRepositoryBundle } from "./adapters/mongodb/mongo-stock-repositories.js";
import { MongoTenantProvider } from "./adapters/mongodb/mongo-tenant-provider.js";
import { createMongoPlatformRepositoryBundle } from "./adapters/mongodb/mongo-platform-repositories.js";
import { PlatformSetupService } from "./platform-setup-service.js";
import { createTestAuthService } from "./test-auth-service.js";

describe("stock API with Mongo repositories", () => {
  let client: MongoClient;
  let mongoServer: MongoMemoryServer;
  let repositories = createMongoStockRepositoryBundle(
    new MongoTenantProvider(new MongoClient("mongodb://127.0.0.1:27017"), "unused")
  );
  let server = buildServer({
    allowLegacyContextHeaders: true,
    allowedOrigins: [],
    authService: createTestAuthService(),
    repositories,
    setupService: new PlatformSetupService(createInMemoryPlatformRepositoryBundle())
  });

  beforeAll(async () => {
    mongoServer = await MongoMemoryServer.create();
    client = new MongoClient(mongoServer.getUri());
    await client.connect();
  });

  afterAll(async () => {
    await server.close();
    await client.close();
    await mongoServer.stop();
  });

  beforeEach(async () => {
    await server.close();

    const tenantProvider = new MongoTenantProvider(client, "yabil_platform_test");
    await tenantProvider.ensureCompanyRecord({
      databaseName: "yabil_company_test",
      id: "company-mongo",
      name: "Mongo Test Company"
    });

    repositories = createMongoStockRepositoryBundle(tenantProvider);
    server = buildServer({
      allowLegacyContextHeaders: true,
      allowedOrigins: [],
      authService: createTestAuthService(),
      repositories,
      setupService: new PlatformSetupService(
        createMongoPlatformRepositoryBundle(client.db("yabil_platform_test"))
      )
    });

    await client.db("yabil_company_test").dropDatabase();
    await client.db("yabil_platform_test").collection("companies").deleteMany({});

    await tenantProvider.ensureCompanyRecord({
      databaseName: "yabil_company_test",
      id: "company-mongo",
      name: "Mongo Test Company"
    });

    const service = new StockCatalogService(repositories);
    const department = await service.createDepartment("company-mongo", {
      code: "BEV",
      name: "Beverages"
    });
    const parentItem = await service.createParentItem("company-mongo", {
      departmentId: department.id,
      itemName: "Cola"
    });
    const sku = await service.createStockSku("company-mongo", {
      barcode: "600100000020",
      description: "Cola Original 24x100ml",
      lastCost: 18,
      packaging: {
        baseUom: "ml",
        conversionFactor: 2400,
        packLabel: "24x100ml"
      },
      parentItemId: parentItem.id,
      pricesIncl: {
        p1: 24,
        p2: 25,
        p3: 26,
        p4: 27,
        p5: 28
      },
      stockCode: "COLA-ORG-24X100",
      supplierReference: "SUP-2",
      variantAttributes: [
        { name: "flavour", value: "Original" }
      ]
    });

    await service.recordOpeningBalance("company-mongo", sku.id, {
      note: "Mongo seed",
      occurredAt: "2026-06-29T09:00:00.000Z",
      quantity: 7,
      unitCost: 18
    });
  });

  it("serves stock master rows through the Mongo-backed API", async () => {
    const response = await server.inject({
      headers: {
        "x-company-id": "company-mongo",
        "x-user-role": "admin"
      },
      method: "GET",
      url: "/api/v1/stock-skus?status=active&sortBy=stockCode"
    });

    expect(response.statusCode).toBe(200);
    const rows = response.json();
    expect(rows).toHaveLength(1);
    expect(rows[0].stockCode).toBe("COLA-ORG-24X100");
    expect(rows[0].currentOnHand).toBe(7);
  });

  it("persists deactivation through the Mongo-backed API", async () => {
    const listResponse = await server.inject({
      headers: {
        "x-company-id": "company-mongo",
        "x-user-role": "admin"
      },
      method: "GET",
      url: "/api/v1/stock-skus?status=active&sortBy=stockCode"
    });

    const rows = listResponse.json();

    const deactivateResponse = await server.inject({
      headers: {
        "x-company-id": "company-mongo",
        "x-user-role": "admin"
      },
      method: "POST",
      url: `/api/v1/stock-skus/${rows[0].skuId}/deactivate`
    });

    expect(deactivateResponse.statusCode).toBe(200);
    expect(deactivateResponse.json().status).toBe("inactive");

    const inactiveRowsResponse = await server.inject({
      headers: {
        "x-company-id": "company-mongo",
        "x-user-role": "admin"
      },
      method: "GET",
      url: "/api/v1/stock-skus?status=inactive&sortBy=stockCode"
    });

    expect(inactiveRowsResponse.statusCode).toBe(200);
    expect(inactiveRowsResponse.json()).toHaveLength(1);
  });

  it("derives purchase and sold summary fields through the Mongo-backed API", async () => {
    const listResponse = await server.inject({
      headers: {
        "x-company-id": "company-mongo",
        "x-user-role": "admin"
      },
      method: "GET",
      url: "/api/v1/stock-skus?status=active&sortBy=stockCode"
    });

    const rows = listResponse.json();

    const grvResponse = await server.inject({
      headers: {
        "x-company-id": "company-mongo",
        "x-user-role": "admin"
      },
      method: "POST",
      payload: {
        occurredAt: "2026-06-30T08:00:00.000Z",
        quantity: 2,
        referenceId: "grv-mongo-1",
        referenceNumber: "GRV-MONGO-1",
        unitCost: 19
      },
      url: `/api/v1/stock-skus/${rows[0].skuId}/grv-receipt`
    });

    expect(grvResponse.statusCode).toBe(200);
    expect(grvResponse.json().currentOnHand).toBe(9);

    const invoiceResponse = await server.inject({
      headers: {
        "x-company-id": "company-mongo",
        "x-user-role": "admin"
      },
      method: "POST",
      payload: {
        occurredAt: "2026-07-01T08:00:00.000Z",
        quantity: 3,
        referenceId: "inv-mongo-1",
        referenceNumber: "INV-MONGO-1"
      },
      url: `/api/v1/stock-skus/${rows[0].skuId}/invoice-issue`
    });

    expect(invoiceResponse.statusCode).toBe(200);
    expect(invoiceResponse.json()).toMatchObject({
      currentOnHand: 6,
      firstPurchasedAt: "2026-06-30T08:00:00.000Z",
      firstSoldAt: "2026-07-01T08:00:00.000Z",
      lastPurchasedAt: "2026-06-30T08:00:00.000Z",
      lastSoldAt: "2026-07-01T08:00:00.000Z"
    });
  });
});
