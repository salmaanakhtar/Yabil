import { NotFoundError, PLATFORM_COLLECTIONS } from "@yabil/domain";
import { type Collection, type Db, MongoClient } from "mongodb";

interface CompanyRecord {
  _id: string;
  createdAt: string;
  databaseName: string;
  id: string;
  name: string;
  updatedAt: string;
}

export interface TenantSeedRecord {
  databaseName: string;
  id: string;
  name: string;
}

export class MongoTenantProvider {
  private readonly databaseCache = new Map<string, Db>();
  private readonly platformDb: Db;
  private readonly companyRecords: Collection<CompanyRecord>;

  constructor(
    private readonly client: MongoClient,
    platformDatabaseName: string
  ) {
    this.platformDb = client.db(platformDatabaseName);
    this.companyRecords = this.platformDb.collection<CompanyRecord>(PLATFORM_COLLECTIONS.companies);
  }

  async ensureCompanyRecord(seed: TenantSeedRecord): Promise<void> {
    const now = new Date().toISOString();

    await this.companyRecords.updateOne(
      { _id: seed.id },
      {
        $set: {
          databaseName: seed.databaseName,
          id: seed.id,
          name: seed.name,
          updatedAt: now
        },
        $setOnInsert: {
          createdAt: now
        }
      },
      { upsert: true }
    );
  }

  async getCompanyDatabase(companyId: string): Promise<Db> {
    const existing = this.databaseCache.get(companyId);

    if (existing) {
      return existing;
    }

    const record = await this.companyRecords.findOne({ _id: companyId });

    if (!record) {
      throw new NotFoundError(`Company ${companyId} does not exist in the platform store.`);
    }

    const db = this.client.db(record.databaseName);
    this.databaseCache.set(companyId, db);
    return db;
  }
}
