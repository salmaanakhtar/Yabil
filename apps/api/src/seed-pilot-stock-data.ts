import { StockCatalogService, type EntityStatus, type StockRepositoryBundle } from "@yabil/domain";

interface PilotSeedSku {
  barcode: string;
  baseUom: string;
  departmentCode: string;
  departmentName: string;
  description: string;
  itemName: string;
  lastCost: number;
  openingBalanceCost: number;
  openingBalanceOccurredAt: string;
  openingBalanceQuantity: number;
  packLabel: string;
  parentKey: string;
  pricesIncl: {
    p1: number;
    p2: number;
    p3: number;
    p4: number;
    p5: number;
  };
  status?: EntityStatus;
  stockCode: string;
  supplierReference: string;
  transactionSeed?: {
    grv?: {
      occurredAt: string;
      quantity: number;
      referenceNumber: string;
      unitCost: number;
    };
    invoice?: {
      occurredAt: string;
      quantity: number;
      referenceNumber: string;
    };
  };
  variantAttributes: Array<{ name: string; value: string }>;
}

const primaryCompanyPilotSeeds: PilotSeedSku[] = [
  {
    barcode: "600100000010",
    baseUom: "ml",
    departmentCode: "BEV",
    departmentName: "Beverages",
    description: "Cola Strawberry 12x100ml",
    itemName: "Cola",
    lastCost: 8.5,
    openingBalanceCost: 8.5,
    openingBalanceOccurredAt: "2026-06-01T08:00:00.000Z",
    openingBalanceQuantity: 5,
    packLabel: "12x100ml",
    parentKey: "cola",
    pricesIncl: {
      p1: 10,
      p2: 10.5,
      p3: 11,
      p4: 11.5,
      p5: 12
    },
    stockCode: "COLA-STR-12X100",
    supplierReference: "SUP-001",
    transactionSeed: {
      grv: {
        occurredAt: "2026-06-05T09:00:00.000Z",
        quantity: 4,
        referenceNumber: "GRV-1001",
        unitCost: 8.75
      },
      invoice: {
        occurredAt: "2026-06-10T11:30:00.000Z",
        quantity: 3,
        referenceNumber: "INV-2001"
      }
    },
    variantAttributes: [{ name: "flavour", value: "Strawberry" }]
  },
  {
    barcode: "600100000020",
    baseUom: "ml",
    departmentCode: "BEV",
    departmentName: "Beverages",
    description: "Cola Original 24x100ml",
    itemName: "Cola",
    lastCost: 18.4,
    openingBalanceCost: 18.1,
    openingBalanceOccurredAt: "2026-06-02T08:30:00.000Z",
    openingBalanceQuantity: 8,
    packLabel: "24x100ml",
    parentKey: "cola",
    pricesIncl: {
      p1: 24,
      p2: 25,
      p3: 26,
      p4: 27,
      p5: 28
    },
    stockCode: "COLA-ORG-24X100",
    supplierReference: "SUP-002",
    variantAttributes: [{ name: "flavour", value: "Original" }]
  },
  {
    barcode: "600200000110",
    baseUom: "g",
    departmentCode: "SNK",
    departmentName: "Snacks",
    description: "Potato Chips Salted 48x36g",
    itemName: "Potato Chips",
    lastCost: 6.2,
    openingBalanceCost: 6,
    openingBalanceOccurredAt: "2026-06-03T07:45:00.000Z",
    openingBalanceQuantity: 12,
    packLabel: "48x36",
    parentKey: "potato-chips",
    pricesIncl: {
      p1: 8.5,
      p2: 9,
      p3: 9.5,
      p4: 10,
      p5: 10.5
    },
    stockCode: "CHIPS-SAL-48X36",
    supplierReference: "SUP-101",
    transactionSeed: {
      grv: {
        occurredAt: "2026-06-06T10:15:00.000Z",
        quantity: 6,
        referenceNumber: "GRV-1002",
        unitCost: 6.25
      }
    },
    variantAttributes: [
      { name: "flavour", value: "Salted" },
      { name: "pack", value: "Case" }
    ]
  },
  {
    barcode: "600300000210",
    baseUom: "l",
    departmentCode: "HOU",
    departmentName: "Household",
    description: "Laundry Detergent Lemon 4x5l",
    itemName: "Laundry Detergent",
    lastCost: 71,
    openingBalanceCost: 70,
    openingBalanceOccurredAt: "2026-06-04T08:15:00.000Z",
    openingBalanceQuantity: 3,
    packLabel: "4x5",
    parentKey: "laundry-detergent",
    pricesIncl: {
      p1: 92,
      p2: 95,
      p3: 98,
      p4: 102,
      p5: 105
    },
    status: "inactive",
    stockCode: "DETERGENT-LEM-4X5L",
    supplierReference: "SUP-301",
    variantAttributes: [{ name: "fragrance", value: "Lemon" }]
  }
];

const tradeCompanyPilotSeeds: PilotSeedSku[] = [
  {
    barcode: "600400000310",
    baseUom: "ml",
    departmentCode: "BEV",
    departmentName: "Beverages",
    description: "Energy Drink Original 24x250ml",
    itemName: "Energy Drink",
    lastCost: 42,
    openingBalanceCost: 41,
    openingBalanceOccurredAt: "2026-06-01T08:00:00.000Z",
    openingBalanceQuantity: 10,
    packLabel: "24x250",
    parentKey: "energy-drink",
    pricesIncl: {
      p1: 55,
      p2: 57,
      p3: 59,
      p4: 61,
      p5: 63
    },
    stockCode: "ENERGY-ORG-24X250",
    supplierReference: "SUP-401",
    transactionSeed: {
      invoice: {
        occurredAt: "2026-06-12T13:00:00.000Z",
        quantity: 2,
        referenceNumber: "INV-4001"
      }
    },
    variantAttributes: [{ name: "flavour", value: "Original" }]
  },
  {
    barcode: "600500000410",
    baseUom: "ea",
    departmentCode: "CON",
    departmentName: "Convenience",
    description: "Bottled Water Still 24x500ml",
    itemName: "Bottled Water",
    lastCost: 18,
    openingBalanceCost: 17.5,
    openingBalanceOccurredAt: "2026-06-02T09:10:00.000Z",
    openingBalanceQuantity: 16,
    packLabel: "24x500",
    parentKey: "bottled-water",
    pricesIncl: {
      p1: 23,
      p2: 24,
      p3: 25,
      p4: 26,
      p5: 27
    },
    stockCode: "WATER-STILL-24X500",
    supplierReference: "SUP-501",
    variantAttributes: [{ name: "type", value: "Still" }]
  }
];

export async function seedPilotStockData(
  repositories: StockRepositoryBundle,
  companyId: string,
  profile: "primary" | "trade"
): Promise<void> {
  const service = new StockCatalogService(repositories);
  const existingRows = await service.listStockMasterRows(companyId, {
    status: "all"
  });

  if (existingRows.length > 0) {
    return;
  }

  const seeds = profile === "primary" ? primaryCompanyPilotSeeds : tradeCompanyPilotSeeds;
  const departments = new Map<string, string>();
  const parentItems = new Map<string, string>();

  for (const seed of seeds) {
    const departmentKey = `${seed.departmentCode}:${seed.departmentName}`;
    let departmentId = departments.get(departmentKey);

    if (!departmentId) {
      const department = await service.createDepartment(companyId, {
        code: seed.departmentCode,
        name: seed.departmentName
      });
      departmentId = department.id;
      departments.set(departmentKey, departmentId);
    }

    const parentKey = `${departmentId}:${seed.parentKey}`;
    let parentItemId = parentItems.get(parentKey);

    if (!parentItemId) {
      const parentItem = await service.createParentItem(companyId, {
        departmentId,
        itemName: seed.itemName
      });
      parentItemId = parentItem.id;
      parentItems.set(parentKey, parentItemId);
    }

    const sku = await service.createStockSku(companyId, {
      barcode: seed.barcode,
      description: seed.description,
      lastCost: seed.lastCost,
      packaging: {
        baseUom: seed.baseUom,
        conversionFactor: parsePackLabel(seed.packLabel),
        packLabel: seed.packLabel
      },
      parentItemId,
      pricesIncl: seed.pricesIncl,
      stockCode: seed.stockCode,
      supplierReference: seed.supplierReference,
      variantAttributes: seed.variantAttributes
    });

    await service.recordOpeningBalance(companyId, sku.id, {
      note: "Pilot sample opening balance",
      occurredAt: seed.openingBalanceOccurredAt,
      quantity: seed.openingBalanceQuantity,
      unitCost: seed.openingBalanceCost
    });

    if (seed.transactionSeed?.grv) {
      await service.recordGrvReceipt(companyId, sku.id, {
        note: "Pilot sample GRV",
        occurredAt: seed.transactionSeed.grv.occurredAt,
        quantity: seed.transactionSeed.grv.quantity,
        referenceNumber: seed.transactionSeed.grv.referenceNumber,
        unitCost: seed.transactionSeed.grv.unitCost
      });
    }

    if (seed.transactionSeed?.invoice) {
      await service.recordInvoiceIssue(companyId, sku.id, {
        note: "Pilot sample invoice issue",
        occurredAt: seed.transactionSeed.invoice.occurredAt,
        quantity: seed.transactionSeed.invoice.quantity,
        referenceNumber: seed.transactionSeed.invoice.referenceNumber
      });
    }

    if (seed.status === "inactive") {
      await service.deactivateStockSku(companyId, sku.id);
    }
  }
}

function parsePackLabel(packLabel: string): number {
  return packLabel
    .split("x")
    .map((value) => Number(value))
    .filter((value) => Number.isFinite(value) && value > 0)
    .reduce((total, value) => total * value, 1);
}
