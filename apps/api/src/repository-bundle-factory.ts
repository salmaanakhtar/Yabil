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
import { seedPilotStockData } from "./seed-pilot-stock-data.js";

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

      await seedPilotStockData(stockRepositories, primaryCompany!.id, "primary");
      await seedPilotStockData(stockRepositories, tradeCompany!.id, "trade");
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

    await seedPilotStockData(stockRepositories, primaryCompany!.id, "primary");
    await seedPilotStockData(stockRepositories, tradeCompany!.id, "trade");
  }

  return {
    async close() {},
    driver: "in-memory",
    platformRepositories,
    stockRepositories
  };
}
