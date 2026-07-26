import { describe, expect, it } from "vitest";
import { StockCatalogService } from "@yabil/domain";

import { createInMemoryStockRepositoryBundle } from "./adapters/in-memory-stock-repositories.js";
import { seedPilotStockData } from "./seed-pilot-stock-data.js";

describe("pilot stock seeding", () => {
  it("seeds a richer primary-company stock catalog with history and inactive review data", async () => {
    const repositories = createInMemoryStockRepositoryBundle();
    const service = new StockCatalogService(repositories);

    await seedPilotStockData(repositories, "company-a", "primary");
    await seedPilotStockData(repositories, "company-a", "primary");

    const rows = await service.listStockMasterRows("company-a", {
      sortBy: "stockCode",
      status: "all"
    });

    expect(rows).toHaveLength(4);
    expect(rows.filter((row) => row.status === "inactive")).toHaveLength(1);

    const strawberryCola = rows.find((row) => row.stockCode === "COLA-STR-12X100");
    expect(strawberryCola?.currentOnHand).toBe(6);

    const history = await service.getHistorySummary("company-a", strawberryCola!.skuId);
    expect(history.currentOnHand).toBe(6);
    expect(history.firstPurchasedAt).toBe("2026-06-05T09:00:00.000Z");
    expect(history.firstSoldAt).toBe("2026-06-10T11:30:00.000Z");
  });

  it("seeds a compact trade-company catalog without duplicating rows", async () => {
    const repositories = createInMemoryStockRepositoryBundle();
    const service = new StockCatalogService(repositories);

    await seedPilotStockData(repositories, "company-trade", "trade");
    await seedPilotStockData(repositories, "company-trade", "trade");

    const rows = await service.listStockMasterRows("company-trade", {
      sortBy: "stockCode",
      status: "all"
    });

    expect(rows).toHaveLength(2);
    expect(rows.find((row) => row.stockCode === "ENERGY-ORG-24X250")?.currentOnHand).toBe(8);
  });
});
