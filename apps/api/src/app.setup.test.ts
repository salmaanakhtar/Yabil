import { beforeEach, describe, expect, it } from "vitest";

import { createInMemoryStockRepositoryBundle } from "./adapters/in-memory-stock-repositories.js";
import { createInMemoryPlatformRepositoryBundle } from "./adapters/in-memory-platform-repositories.js";
import { buildServer } from "./app.js";
import { AuthService } from "./auth-service.js";
import { PlatformSetupService } from "./platform-setup-service.js";
import type { PlatformRepositoryBundle } from "./platform-repositories.js";

describe("platform setup API", () => {
  let platformRepositories: PlatformRepositoryBundle;
  let server = buildServer({
    allowLegacyContextHeaders: false,
    allowedOrigins: [],
    authService: new AuthService({
      accessTokenTtlSeconds: 900,
      jwtSecret: "phase-5-test-secret",
      refreshTokenTtlDays: 30,
      repositories: createInMemoryPlatformRepositoryBundle()
    }),
    repositories: createInMemoryStockRepositoryBundle(),
    setupService: new PlatformSetupService(createInMemoryPlatformRepositoryBundle())
  });

  beforeEach(async () => {
    await server.close();
    platformRepositories = createInMemoryPlatformRepositoryBundle();

    server = buildServer({
      allowLegacyContextHeaders: false,
      allowedOrigins: [],
      authService: new AuthService({
        accessTokenTtlSeconds: 900,
        jwtSecret: "phase-5-test-secret",
        refreshTokenTtlDays: 30,
        repositories: platformRepositories
      }),
      repositories: createInMemoryStockRepositoryBundle(),
      setupService: new PlatformSetupService(platformRepositories)
    });
  });

  it("reports bootstrap_required for a fresh platform and bootstraps the first tenant", async () => {
    const statusResponse = await server.inject({
      method: "GET",
      url: "/api/v1/setup/status"
    });

    expect(statusResponse.statusCode).toBe(200);
    expect(statusResponse.json()).toEqual({
      companyCount: 0,
      reason: null,
      setupState: "bootstrap_required",
      userCount: 0
    });

    const bootstrapResponse = await server.inject({
      method: "POST",
      payload: {
        adminDisplayName: "System Admin",
        adminPassword: "Admin123!",
        adminUsername: "owner",
        companyName: "Acme Distribution"
      },
      url: "/api/v1/setup/bootstrap"
    });

    expect(bootstrapResponse.statusCode).toBe(200);
    const bootstrapBody = bootstrapResponse.json();
    expect(bootstrapBody.bootstrap.companyId).toBe("acme-distribution");
    expect(bootstrapBody.bootstrap.databaseName).toBe("yabil_acme_distribution");
    expect(bootstrapBody.session.activeCompanyId).toBe("acme-distribution");
    expect(bootstrapBody.session.activeRole).toBe("admin");

    const setupStatusAfterBootstrap = await server.inject({
      method: "GET",
      url: "/api/v1/setup/status"
    });

    expect(setupStatusAfterBootstrap.json()).toEqual({
      companyCount: 1,
      reason: null,
      setupState: "ready",
      userCount: 1
    });

    const stockResponse = await server.inject({
      headers: {
        authorization: `Bearer ${bootstrapBody.accessToken}`
      },
      method: "GET",
      url: "/api/v1/stock-skus?status=active&sortBy=stockCode"
    });

    expect(stockResponse.statusCode).toBe(200);
    expect(stockResponse.json()).toEqual([]);
  });

  it("rejects direct login before bootstrap has run", async () => {
    const loginResponse = await server.inject({
      method: "POST",
      payload: {
        password: "Admin123!",
        username: "owner"
      },
      url: "/api/v1/session/login"
    });

    expect(loginResponse.statusCode).toBe(409);
    expect(loginResponse.json().message).toBe("Platform setup is required before sign-in.");
  });

  it("blocks repeat bootstrap once the platform is initialized", async () => {
    await server.inject({
      method: "POST",
      payload: {
        adminDisplayName: "System Admin",
        adminPassword: "Admin123!",
        adminUsername: "owner",
        companyName: "Acme Distribution"
      },
      url: "/api/v1/setup/bootstrap"
    });

    const secondBootstrapResponse = await server.inject({
      method: "POST",
      payload: {
        adminDisplayName: "Second Admin",
        adminPassword: "Admin123!",
        adminUsername: "owner2",
        companyName: "Second Company"
      },
      url: "/api/v1/setup/bootstrap"
    });

    expect(secondBootstrapResponse.statusCode).toBe(409);
  });

  it("reports inconsistent when platform records are only partially initialized", async () => {
    await platformRepositories.companies.upsert({
      databaseName: "yabil_partial",
      id: "partial-company",
      name: "Partial Company"
    });

    const statusResponse = await server.inject({
      method: "GET",
      url: "/api/v1/setup/status"
    });

    expect(statusResponse.statusCode).toBe(200);
    expect(statusResponse.json()).toEqual({
      companyCount: 1,
      reason:
        "Platform records are inconsistent. A company or user exists without the matching setup data.",
      setupState: "inconsistent",
      userCount: 0
    });
  });
});
