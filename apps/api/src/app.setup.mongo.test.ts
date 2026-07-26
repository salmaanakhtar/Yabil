import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { MongoClient } from "mongodb";
import { MongoMemoryServer } from "mongodb-memory-server";

import { buildServer } from "./app.js";
import { createMongoPlatformRepositoryBundle } from "./adapters/mongodb/mongo-platform-repositories.js";
import { createMongoStockRepositoryBundle } from "./adapters/mongodb/mongo-stock-repositories.js";
import { MongoTenantProvider } from "./adapters/mongodb/mongo-tenant-provider.js";
import { AuthService } from "./auth-service.js";
import { PlatformSetupService } from "./platform-setup-service.js";

describe("platform setup API with Mongo repositories", () => {
  let client: MongoClient;
  let mongoServer: MongoMemoryServer;
  let server = buildServer({
    allowLegacyContextHeaders: false,
    allowedOrigins: [],
    authService: new AuthService({
      accessTokenTtlSeconds: 900,
      jwtSecret: "phase-5-mongo-test-secret",
      refreshTokenTtlDays: 30,
      repositories: createMongoPlatformRepositoryBundle(new MongoClient("mongodb://127.0.0.1:27017").db("unused"))
    }),
    repositories: createMongoStockRepositoryBundle(
      new MongoTenantProvider(new MongoClient("mongodb://127.0.0.1:27017"), "unused")
    ),
    setupService: new PlatformSetupService(
      createMongoPlatformRepositoryBundle(new MongoClient("mongodb://127.0.0.1:27017").db("unused"))
    )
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
    await client.db("yabil_platform_test_phase5").dropDatabase();

    const tenantProvider = new MongoTenantProvider(client, "yabil_platform_test_phase5");
    const platformRepositories = createMongoPlatformRepositoryBundle(
      client.db("yabil_platform_test_phase5")
    );

    server = buildServer({
      allowLegacyContextHeaders: false,
      allowedOrigins: [],
      authService: new AuthService({
        accessTokenTtlSeconds: 900,
        jwtSecret: "phase-5-mongo-test-secret",
        refreshTokenTtlDays: 30,
        repositories: platformRepositories
      }),
      repositories: createMongoStockRepositoryBundle(tenantProvider),
      setupService: new PlatformSetupService(platformRepositories)
    });
  });

  it("bootstraps the first company and resolves its company database through the Mongo tenant provider", async () => {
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

    const stockResponse = await server.inject({
      headers: {
        authorization: `Bearer ${bootstrapBody.accessToken}`
      },
      method: "GET",
      url: "/api/v1/stock-skus?status=active&sortBy=stockCode"
    });

    expect(stockResponse.statusCode).toBe(200);
    expect(stockResponse.json()).toEqual([]);

    const transactionIndexes = await client
      .db("yabil_acme_distribution")
      .collection("stock_transactions")
      .indexes();
    expect(transactionIndexes.map((index) => index.name)).toContain("skuId_1_occurredAt_1");

    const platformCompanyRecord = await client
      .db("yabil_platform_test_phase5")
      .collection<{ _id: string; databaseName: string }>("companies")
      .findOne({ _id: "acme-distribution" });

    expect(platformCompanyRecord?.databaseName).toBe("yabil_acme_distribution");
  });
});
