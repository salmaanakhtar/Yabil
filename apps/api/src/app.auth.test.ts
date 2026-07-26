import { beforeEach, describe, expect, it } from "vitest";

import { createInMemoryStockRepositoryBundle } from "./adapters/in-memory-stock-repositories.js";
import { createInMemoryPlatformRepositoryBundle } from "./adapters/in-memory-platform-repositories.js";
import { buildServer } from "./app.js";
import { AuthService } from "./auth-service.js";
import type { ApiRuntimeConfig } from "./config.js";
import { PlatformSetupService } from "./platform-setup-service.js";
import type { PlatformRepositoryBundle } from "./platform-repositories.js";
import { seedDemoAuthData } from "./seed-demo-auth-data.js";
import { seedDemoStockData } from "./seed-demo-data.js";

const testConfig: ApiRuntimeConfig = {
  allowLegacyContextHeaders: false,
  allowedOrigins: [],
  authAccessTokenTtlSeconds: 900,
  authJwtSecret: "phase-4-test-secret",
  authRefreshTokenTtlDays: 30,
  defaultCompanyDatabaseName: "yabil_test_company",
  defaultCompanyId: "company-a",
  defaultCompanyName: "Company A",
  demoAdminPassword: "Admin123!",
  demoAdminUsername: "admin",
  demoStockManagerPassword: "Manager123!",
  demoStockManagerUsername: "stockmanager",
  demoStandardPassword: "Viewer123!",
  demoStandardUsername: "viewer",
  mongodbPlatformDatabaseName: "yabil_platform_test",
  mongodbUri: null,
  port: 3000,
  seedDemoData: true
};

describe("auth API", () => {
  let platformRepositories: PlatformRepositoryBundle;
  let server = buildServer({
    allowLegacyContextHeaders: false,
    allowedOrigins: [],
    authService: new AuthService({
      accessTokenTtlSeconds: testConfig.authAccessTokenTtlSeconds,
      jwtSecret: testConfig.authJwtSecret,
      refreshTokenTtlDays: testConfig.authRefreshTokenTtlDays,
      repositories: createInMemoryPlatformRepositoryBundle()
    }),
    repositories: createInMemoryStockRepositoryBundle(),
    setupService: new PlatformSetupService(createInMemoryPlatformRepositoryBundle())
  });

  beforeEach(async () => {
    await server.close();
    platformRepositories = createInMemoryPlatformRepositoryBundle();
    const stockRepositories = createInMemoryStockRepositoryBundle();
    const seededAuth = await seedDemoAuthData(platformRepositories, testConfig);

    await seedDemoStockData(stockRepositories, testConfig.defaultCompanyId);
    await seedDemoStockData(stockRepositories, seededAuth.companies[1]!.id, {
      barcode: "600100000020",
      description: "Cola Original 24x100ml",
      openingBalanceQuantity: 8,
      packLabel: "24x100ml",
      pricesIncl: {
        p1: 24,
        p2: 25,
        p3: 26,
        p4: 27,
        p5: 28
      },
      stockCode: "COLA-ORG-24X100",
      supplierReference: "SUP-002",
      variantValue: "Original"
    });

    server = buildServer({
      allowLegacyContextHeaders: false,
      allowedOrigins: [],
      authService: new AuthService({
        accessTokenTtlSeconds: testConfig.authAccessTokenTtlSeconds,
        jwtSecret: testConfig.authJwtSecret,
        refreshTokenTtlDays: testConfig.authRefreshTokenTtlDays,
        repositories: platformRepositories
      }),
      repositories: stockRepositories,
      setupService: new PlatformSetupService(platformRepositories)
    });
  });

  it("requires company selection before company-scoped routes for multi-company users", async () => {
    const loginResponse = await server.inject({
      method: "POST",
      payload: {
        password: testConfig.demoAdminPassword,
        username: testConfig.demoAdminUsername
      },
      url: "/api/v1/session/login"
    });

    expect(loginResponse.statusCode).toBe(200);
    const loginBody = loginResponse.json();
    expect(loginBody.session.activeCompanyId).toBeNull();
    expect(loginBody.session.companies).toHaveLength(2);

    const blockedStockResponse = await server.inject({
      headers: {
        authorization: `Bearer ${loginBody.accessToken}`
      },
      method: "GET",
      url: "/api/v1/stock-skus?status=active&sortBy=stockCode"
    });

    expect(blockedStockResponse.statusCode).toBe(403);

    const selectCompanyResponse = await server.inject({
      headers: {
        authorization: `Bearer ${loginBody.accessToken}`
      },
      method: "POST",
      payload: {
        companyId: testConfig.defaultCompanyId
      },
      url: "/api/v1/session/select-company"
    });

    expect(selectCompanyResponse.statusCode).toBe(200);
    const selectCompanyBody = selectCompanyResponse.json();
    expect(selectCompanyBody.session.activeCompanyId).toBe(testConfig.defaultCompanyId);
    expect(selectCompanyBody.session.activeRole).toBe("admin");

    const staleTokenResponse = await server.inject({
      headers: {
        authorization: `Bearer ${loginBody.accessToken}`
      },
      method: "GET",
      url: "/api/v1/stock-skus?status=active&sortBy=stockCode"
    });

    expect(staleTokenResponse.statusCode).toBe(401);

    const stockResponse = await server.inject({
      headers: {
        authorization: `Bearer ${selectCompanyBody.accessToken}`
      },
      method: "GET",
      url: "/api/v1/stock-skus?status=active&sortBy=stockCode"
    });

    expect(stockResponse.statusCode).toBe(200);
    expect(stockResponse.json()[0].stockCode).toBe("COLA-STR-12X100");
  });

  it("lets multi-company users switch company context and get tenant-scoped stock rows", async () => {
    const loginResponse = await server.inject({
      method: "POST",
      payload: {
        password: testConfig.demoAdminPassword,
        username: testConfig.demoAdminUsername
      },
      url: "/api/v1/session/login"
    });
    const loginBody = loginResponse.json();

    const selectCompanyResponse = await server.inject({
      headers: {
        authorization: `Bearer ${loginBody.accessToken}`
      },
      method: "POST",
      payload: {
        companyId: `${testConfig.defaultCompanyId}-trade`
      },
      url: "/api/v1/session/select-company"
    });

    expect(selectCompanyResponse.statusCode).toBe(200);
    const selectCompanyBody = selectCompanyResponse.json();
    expect(selectCompanyBody.session.activeCompanyId).toBe(`${testConfig.defaultCompanyId}-trade`);

    const stockResponse = await server.inject({
      headers: {
        authorization: `Bearer ${selectCompanyBody.accessToken}`
      },
      method: "GET",
      url: "/api/v1/stock-skus?status=active&sortBy=stockCode"
    });

    expect(stockResponse.statusCode).toBe(200);
    expect(stockResponse.json()[0].stockCode).toBe("COLA-ORG-24X100");
  });

  it("auto-selects the single company for standard users and blocks mutations", async () => {
    const loginResponse = await server.inject({
      method: "POST",
      payload: {
        password: testConfig.demoStandardPassword,
        username: testConfig.demoStandardUsername
      },
      url: "/api/v1/session/login"
    });

    expect(loginResponse.statusCode).toBe(200);
    const loginBody = loginResponse.json();
    expect(loginBody.session.activeCompanyId).toBe(testConfig.defaultCompanyId);
    expect(loginBody.session.activeRole).toBe("standard_user");

    const stockResponse = await server.inject({
      headers: {
        authorization: `Bearer ${loginBody.accessToken}`
      },
      method: "GET",
      url: "/api/v1/stock-skus?status=active&sortBy=stockCode"
    });

    expect(stockResponse.statusCode).toBe(200);

    const mutationResponse = await server.inject({
      headers: {
        authorization: `Bearer ${loginBody.accessToken}`
      },
      method: "POST",
      payload: {
        code: "DRY",
        name: "Dry Goods"
      },
      url: "/api/v1/departments"
    });

    expect(mutationResponse.statusCode).toBe(403);
  });

  it("allows stock managers to maintain stock while blocking department maintenance", async () => {
    const loginResponse = await server.inject({
      method: "POST",
      payload: {
        password: testConfig.demoStockManagerPassword,
        username: testConfig.demoStockManagerUsername
      },
      url: "/api/v1/session/login"
    });

    expect(loginResponse.statusCode).toBe(200);
    const loginBody = loginResponse.json();
    expect(loginBody.session.activeCompanyId).toBe(testConfig.defaultCompanyId);
    expect(loginBody.session.activeRole).toBe("stock_manager");
    expect(loginBody.session.activePermissions).toContain("manage_skus");
    expect(loginBody.session.activePermissions).not.toContain("manage_departments");

    const stockResponse = await server.inject({
      headers: {
        authorization: `Bearer ${loginBody.accessToken}`
      },
      method: "GET",
      url: "/api/v1/departments"
    });

    expect(stockResponse.statusCode).toBe(200);
    const department = stockResponse.json()[0];

    const blockedDepartmentResponse = await server.inject({
      headers: {
        authorization: `Bearer ${loginBody.accessToken}`
      },
      method: "POST",
      payload: {
        code: "NEW",
        name: "New Department"
      },
      url: "/api/v1/departments"
    });

    expect(blockedDepartmentResponse.statusCode).toBe(403);

    const parentItemResponse = await server.inject({
      headers: {
        authorization: `Bearer ${loginBody.accessToken}`
      },
      method: "POST",
      payload: {
        departmentId: department.id,
        itemName: "Stock Manager Cola"
      },
      url: "/api/v1/parent-items"
    });

    expect(parentItemResponse.statusCode).toBe(200);
    const parentItem = parentItemResponse.json();

    const skuResponse = await server.inject({
      headers: {
        authorization: `Bearer ${loginBody.accessToken}`
      },
      method: "POST",
      payload: {
        barcode: "600100000099",
        description: "Stock Manager Cola 12x100ml",
        lastCost: 10,
        packaging: {
          baseUom: "ml",
          conversionFactor: 1200,
          packLabel: "12x100ml"
        },
        parentItemId: parentItem.id,
        pricesIncl: {
          p1: 11,
          p2: 12,
          p3: 13,
          p4: 14,
          p5: 15
        },
        stockCode: "STOCK-MANAGER-COLA-12X100",
        supplierReference: "SUP-MANAGER",
        variantAttributes: [
          { name: "flavour", value: "Manager" }
        ]
      },
      url: "/api/v1/stock-skus"
    });

    expect(skuResponse.statusCode).toBe(200);
    const sku = skuResponse.json();

    const openingBalanceResponse = await server.inject({
      headers: {
        authorization: `Bearer ${loginBody.accessToken}`
      },
      method: "POST",
      payload: {
        occurredAt: "2026-07-01T09:00:00.000Z",
        quantity: 4,
        unitCost: 10
      },
      url: `/api/v1/stock-skus/${sku.id}/opening-balance`
    });

    expect(openingBalanceResponse.statusCode).toBe(200);
    expect(openingBalanceResponse.json().currentOnHand).toBe(4);
  });

  it("supports refresh and logout for authenticated sessions", async () => {
    const loginResponse = await server.inject({
      method: "POST",
      payload: {
        password: testConfig.demoStandardPassword,
        username: testConfig.demoStandardUsername
      },
      url: "/api/v1/session/login"
    });

    expect(loginResponse.statusCode).toBe(200);
    const loginBody = loginResponse.json();

    const refreshResponse = await server.inject({
      method: "POST",
      payload: {
        refreshToken: loginBody.refreshToken
      },
      url: "/api/v1/session/refresh"
    });

    expect(refreshResponse.statusCode).toBe(200);
    const refreshBody = refreshResponse.json();
    expect(refreshBody.refreshToken).not.toBe(loginBody.refreshToken);

    const logoutResponse = await server.inject({
      headers: {
        authorization: `Bearer ${refreshBody.accessToken}`
      },
      method: "POST",
      url: "/api/v1/session/logout"
    });

    expect(logoutResponse.statusCode).toBe(200);

    const sessionResponse = await server.inject({
      headers: {
        authorization: `Bearer ${refreshBody.accessToken}`
      },
      method: "GET",
      url: "/api/v1/session/current"
    });

    expect(sessionResponse.statusCode).toBe(401);
  });

  it("returns 401 when an authenticated request uses an invalid access token", async () => {
    const response = await server.inject({
      headers: {
        authorization: "Bearer not-a-valid-token"
      },
      method: "GET",
      url: "/api/v1/session/current"
    });

    expect(response.statusCode).toBe(401);
    expect(response.json()).toMatchObject({
      error: "unauthorized"
    });
  });
});
