import { type StockRepositoryBundle } from "@yabil/domain";
import { MongoClient } from "mongodb";

import { createInMemoryPlatformRepositoryBundle } from "./adapters/in-memory-platform-repositories.js";
import { createInMemoryStockRepositoryBundle } from "./adapters/in-memory-stock-repositories.js";
import { createMongoPlatformRepositoryBundle } from "./adapters/mongodb/mongo-platform-repositories.js";
import { createMongoStockRepositoryBundle } from "./adapters/mongodb/mongo-stock-repositories.js";
import { MongoTenantProvider } from "./adapters/mongodb/mongo-tenant-provider.js";
import { type ApiRuntimeConfig } from "./config.js";
import { type PlatformRepositoryBundle } from "./platform-repositories.js";
import { seedDemoAuthData } from "./seed-demo-auth-data.js";
import { seedDemoStockData } from "./seed-demo-data.js";

export interface RepositoryRuntime {
  close(): Promise<void>;
  driver: "in-memory" | "mongodb";
  platformRepositories: PlatformRepositoryBundle;
  stockRepositories: StockRepositoryBundle;
}

export async function createRepositoryRuntime(
  config: ApiRuntimeConfig
): Promise<RepositoryRuntime> {
  if (config.mongodbUri) {
    const client = new MongoClient(config.mongodbUri);
    await client.connect();

    const tenantProvider = new MongoTenantProvider(
      client,
      config.mongodbPlatformDatabaseName
    );

    const platformRepositories = createMongoPlatformRepositoryBundle(
      client.db(config.mongodbPlatformDatabaseName)
    );
    const stockRepositories = createMongoStockRepositoryBundle(tenantProvider);

    if (config.seedDemoData) {
      const seededAuth = await seedDemoAuthData(platformRepositories, config);
      const [primaryCompany, tradeCompany] = seededAuth.companies;

      await seedDemoStockData(stockRepositories, primaryCompany!.id);
      await seedDemoStockData(stockRepositories, tradeCompany!.id, {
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
    }

    return {
      async close() {
        await client.close();
      },
      driver: "mongodb",
      platformRepositories,
      stockRepositories
    };
  }

  const platformRepositories = createInMemoryPlatformRepositoryBundle();
  const stockRepositories = createInMemoryStockRepositoryBundle();

  if (config.seedDemoData) {
    const seededAuth = await seedDemoAuthData(platformRepositories, config);
    const [primaryCompany, tradeCompany] = seededAuth.companies;

    await seedDemoStockData(stockRepositories, primaryCompany!.id);
    await seedDemoStockData(stockRepositories, tradeCompany!.id, {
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
  }

  return {
    async close() {},
    driver: "in-memory",
    platformRepositories,
    stockRepositories
  };
}
