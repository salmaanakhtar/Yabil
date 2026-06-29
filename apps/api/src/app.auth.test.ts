import { beforeEach, describe, expect, it } from "vitest";

import { createInMemoryStockRepositoryBundle } from "./adapters/in-memory-stock-repositories.js";
import { createInMemoryPlatformRepositoryBundle } from "./adapters/in-memory-platform-repositories.js";
import { buildServer } from "./app.js";
import { AuthService } from "./auth-service.js";
import type { ApiRuntimeConfig } from "./config.js";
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
    repositories: createInMemoryStockRepositoryBundle()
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
      repositories: stockRepositories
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
});
