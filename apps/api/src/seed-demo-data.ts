import { StockCatalogService, type StockRepositoryBundle } from "@yabil/domain";

interface DemoStockSeedOptions {
  barcode: string;
  departmentCode: string;
  departmentName: string;
  description: string;
  itemName: string;
  openingBalanceQuantity: number;
  packLabel: string;
  pricesIncl: {
    p1: number;
    p2: number;
    p3: number;
    p4: number;
    p5: number;
  };
  stockCode: string;
  supplierReference: string;
  variantName: string;
  variantValue: string;
}

export async function seedDemoStockData(
  repositories: StockRepositoryBundle,
  companyId: string,
  options?: Partial<DemoStockSeedOptions>
): Promise<void> {
  const seed = {
    barcode: "600100000010",
    departmentCode: "BEV",
    departmentName: "Beverages",
    description: "Cola Strawberry 12x100ml",
    itemName: "Cola",
    openingBalanceQuantity: 5,
    packLabel: "12x100ml",
    pricesIncl: {
      p1: 10,
      p2: 10.5,
      p3: 11,
      p4: 11.5,
      p5: 12
    },
    stockCode: "COLA-STR-12X100",
    supplierReference: "SUP-001",
    variantName: "flavour",
    variantValue: "Strawberry",
    ...options
  } satisfies DemoStockSeedOptions;

  const service = new StockCatalogService(repositories);
  const existingRows = await service.listStockMasterRows(companyId, {
    status: "all"
  });

  if (existingRows.length > 0) {
    return;
  }

  const beverages = await service.createDepartment(companyId, {
    code: seed.departmentCode,
    name: seed.departmentName
  });

  const parentItem = await service.createParentItem(companyId, {
    departmentId: beverages.id,
    itemName: seed.itemName
  });

  const sku = await service.createStockSku(companyId, {
    barcode: seed.barcode,
    description: seed.description,
    lastCost: 8.5,
    packaging: {
      baseUom: "ml",
      conversionFactor: 1200,
      packLabel: seed.packLabel
    },
    parentItemId: parentItem.id,
    pricesIncl: seed.pricesIncl,
    stockCode: seed.stockCode,
    supplierReference: seed.supplierReference,
    variantAttributes: [
      { name: seed.variantName, value: seed.variantValue }
    ]
  });

  await service.recordOpeningBalance(companyId, sku.id, {
    note: "Demo opening balance",
    occurredAt: new Date().toISOString(),
    quantity: seed.openingBalanceQuantity,
    unitCost: 8.5
  });
}
