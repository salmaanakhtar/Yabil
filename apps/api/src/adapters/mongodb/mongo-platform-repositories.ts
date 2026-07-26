import { PLATFORM_COLLECTIONS } from "@yabil/domain";
import { type Db } from "mongodb";

import type { PlatformRepositoryBundle } from "../../platform-repositories.js";
import type {
  PlatformCompanyMembershipView,
  PlatformCompanyRecord,
  PlatformSessionRecord,
  PlatformUserCompanyRecord,
  PlatformUserRecord
} from "../../platform-types.js";

export function createMongoPlatformRepositoryBundle(platformDb: Db): PlatformRepositoryBundle {
  type CompanyDocument = PlatformCompanyRecord & { _id: string };
  type SessionDocument = PlatformSessionRecord & { _id: string };
  type UserDocument = PlatformUserRecord & { _id: string };

  const companies = platformDb.collection<CompanyDocument>(PLATFORM_COLLECTIONS.companies);
  const sessions = platformDb.collection<SessionDocument>(PLATFORM_COLLECTIONS.sessions);
  const userCompanies = platformDb.collection<PlatformUserCompanyRecord>(
    PLATFORM_COLLECTIONS.userCompanies
  );
  const users = platformDb.collection<UserDocument>(PLATFORM_COLLECTIONS.users);
  let indexesPromise: Promise<void> | null = null;

  async function ensureIndexes() {
    indexesPromise ??= Promise.all([
      companies.createIndex({ id: 1 }, { unique: true }),
      sessions.createIndex({ expiresAt: 1 }),
      userCompanies.createIndex({ companyId: 1, userId: 1 }, { unique: true }),
      users.createIndex({ username: 1 }, { unique: true })
    ]).then(() => undefined);

    try {
      await indexesPromise;
    } catch (error) {
      indexesPromise = null;
      throw error;
    }
  }

  return {
    companies: {
      async count() {
        await ensureIndexes();
        return companies.countDocuments();
      },
      async getById(companyId: string) {
        await ensureIndexes();
        return mapCompany(await companies.findOne({ _id: companyId }));
      },
      async listForUser(userId: string) {
        await ensureIndexes();
        const memberships = await userCompanies.find({ userId }).toArray();

        if (memberships.length === 0) {
          return [];
        }

        const companyIds = memberships.map((item) => item.companyId);
        const companyRows = await companies
          .find({
            _id: { $in: companyIds }
          })
          .toArray();

        const companyMap = new Map(companyRows.map((item) => [item.id, item]));
        const rows: PlatformCompanyMembershipView[] = memberships.flatMap((membership) => {
          const company = companyMap.get(membership.companyId);

          if (!company) {
            return [];
          }

          return [
            {
              companyId: company.id,
              companyName: company.name,
              role: membership.role
            }
          ];
        });

        return rows.sort((left, right) => left.companyName.localeCompare(right.companyName));
      },
      async upsert(input) {
        await ensureIndexes();
        const timestamp = new Date().toISOString();

        await companies.updateOne(
          { _id: input.id },
          {
            $set: {
              databaseName: input.databaseName,
              id: input.id,
              name: input.name,
              updatedAt: timestamp
            },
            $setOnInsert: {
              createdAt: timestamp
            }
          },
          { upsert: true }
        );

        const record = mapCompany(await companies.findOne({ _id: input.id }));

        if (!record) {
          throw new Error(`Failed to upsert company ${input.id}.`);
        }

        return record;
      }
    },
    sessions: {
      async create(input) {
        await ensureIndexes();
        const timestamp = new Date().toISOString();
        const next: PlatformSessionRecord = {
          activeCompanyId: input.activeCompanyId,
          createdAt: timestamp,
          expiresAt: input.expiresAt,
          id: input.id,
          refreshTokenHash: input.refreshTokenHash,
          revokedAt: null,
          updatedAt: timestamp,
          userId: input.userId
        };

        await sessions.insertOne({
          ...next,
          _id: next.id
        });

        return next;
      },
      async getById(sessionId: string) {
        await ensureIndexes();
        return mapSession(await sessions.findOne({ _id: sessionId }));
      },
      async revoke(sessionId: string, revokedAt: string) {
        await ensureIndexes();
        await sessions.findOneAndUpdate(
          { _id: sessionId },
          {
            $set: {
              revokedAt,
              updatedAt: revokedAt
            }
          }
        );

        return mapSession(await sessions.findOne({ _id: sessionId }));
      },
      async update(sessionId: string, input) {
        await ensureIndexes();
        await sessions.findOneAndUpdate(
          { _id: sessionId },
          {
            $set: {
              ...input,
              updatedAt: new Date().toISOString()
            }
          }
        );

        return mapSession(await sessions.findOne({ _id: sessionId }));
      }
    },
    userCompanies: {
      async getUserCompany(userId: string, companyId: string) {
        await ensureIndexes();
        return userCompanies.findOne({ companyId, userId });
      },
      async upsert(input) {
        await ensureIndexes();
        const timestamp = new Date().toISOString();

        await userCompanies.updateOne(
          { companyId: input.companyId, userId: input.userId },
          {
            $set: {
              companyId: input.companyId,
              role: input.role,
              updatedAt: timestamp,
              userId: input.userId
            },
            $setOnInsert: {
              createdAt: timestamp,
              id: input.id
            }
          },
          { upsert: true }
        );

        const record = await userCompanies.findOne({
          companyId: input.companyId,
          userId: input.userId
        });

        if (!record) {
          throw new Error(
            `Failed to upsert user/company membership ${input.userId}:${input.companyId}.`
          );
        }

        return record;
      }
    },
    users: {
      async count() {
        await ensureIndexes();
        return users.countDocuments();
      },
      async getById(userId: string) {
        await ensureIndexes();
        return mapUser(await users.findOne({ _id: userId }));
      },
      async getByUsername(username: string) {
        await ensureIndexes();
        return mapUser(await users.findOne({ username: username.trim().toLowerCase() }));
      },
      async upsert(input) {
        await ensureIndexes();
        const timestamp = new Date().toISOString();

        await users.updateOne(
          { _id: input.id },
          {
            $set: {
              displayName: input.displayName,
              id: input.id,
              passwordHash: input.passwordHash,
              status: input.status,
              updatedAt: timestamp,
              username: input.username.trim().toLowerCase()
            },
            $setOnInsert: {
              createdAt: timestamp
            }
          },
          { upsert: true }
        );

        const record = mapUser(await users.findOne({ _id: input.id }));

        if (!record) {
          throw new Error(`Failed to upsert user ${input.id}.`);
        }

        return record;
      }
    }
  };
}

function mapCompany(document: (PlatformCompanyRecord & { _id: string }) | null) {
  if (!document) {
    return null;
  }

  const { _id: _ignored, ...rest } = document;
  return rest;
}

function mapSession(document: (PlatformSessionRecord & { _id: string }) | null) {
  if (!document) {
    return null;
  }

  const { _id: _ignored, ...rest } = document;
  return rest;
}

function mapUser(document: (PlatformUserRecord & { _id: string }) | null) {
  if (!document) {
    return null;
  }

  const { _id: _ignored, ...rest } = document;
  return rest;
}
