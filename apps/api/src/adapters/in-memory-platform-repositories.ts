import { randomUUID } from "node:crypto";

import type { UserRole } from "@yabil/domain";

import type { PlatformRepositoryBundle } from "../platform-repositories.js";
import type {
  PlatformCompanyMembershipView,
  PlatformCompanyRecord,
  PlatformSessionRecord,
  PlatformUserCompanyRecord,
  PlatformUserRecord
} from "../platform-types.js";

export function createInMemoryPlatformRepositoryBundle(): PlatformRepositoryBundle {
  const users = new Map<string, PlatformUserRecord>();
  const companies = new Map<string, PlatformCompanyRecord>();
  const userCompanies = new Map<string, PlatformUserCompanyRecord>();
  const sessions = new Map<string, PlatformSessionRecord>();

  const now = () => new Date().toISOString();

  return {
    companies: {
      async count() {
        return companies.size;
      },
      async getById(companyId: string) {
        return companies.get(companyId) ?? null;
      },
      async listForUser(userId: string) {
        const memberships = [...userCompanies.values()].filter((item) => item.userId === userId);
        const rows: PlatformCompanyMembershipView[] = [];

        for (const membership of memberships) {
          const company = companies.get(membership.companyId);

          if (company) {
            rows.push({
              companyId: company.id,
              companyName: company.name,
              role: membership.role
            });
          }
        }

        return rows.sort((left, right) => left.companyName.localeCompare(right.companyName));
      },
      async upsert(input) {
        const timestamp = now();
        const existing = companies.get(input.id);
        const next: PlatformCompanyRecord = {
          createdAt: existing?.createdAt ?? timestamp,
          databaseName: input.databaseName,
          id: input.id,
          name: input.name,
          updatedAt: timestamp
        };

        companies.set(next.id, next);
        return next;
      }
    },
    sessions: {
      async create(input) {
        const timestamp = now();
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

        sessions.set(next.id, next);
        return next;
      },
      async getById(sessionId: string) {
        return sessions.get(sessionId) ?? null;
      },
      async revoke(sessionId: string, revokedAt: string) {
        const existing = sessions.get(sessionId);

        if (!existing) {
          return null;
        }

        const next: PlatformSessionRecord = {
          ...existing,
          revokedAt,
          updatedAt: revokedAt
        };

        sessions.set(sessionId, next);
        return next;
      },
      async update(sessionId: string, input) {
        const existing = sessions.get(sessionId);

        if (!existing) {
          return null;
        }

        const next: PlatformSessionRecord = {
          ...existing,
          ...input,
          updatedAt: now()
        };

        sessions.set(sessionId, next);
        return next;
      }
    },
    userCompanies: {
      async getUserCompany(userId: string, companyId: string) {
        return (
          [...userCompanies.values()].find(
            (item) => item.userId === userId && item.companyId === companyId
          ) ?? null
        );
      },
      async upsert(input) {
        const timestamp = now();
        const recordId = input.id || randomUUID();
        const existing = userCompanies.get(recordId);
        const next: PlatformUserCompanyRecord = {
          companyId: input.companyId,
          createdAt: existing?.createdAt ?? timestamp,
          id: recordId,
          role: input.role,
          updatedAt: timestamp,
          userId: input.userId
        };

        userCompanies.set(recordId, next);
        return next;
      }
    },
    users: {
      async count() {
        return users.size;
      },
      async getById(userId: string) {
        return users.get(userId) ?? null;
      },
      async getByUsername(username: string) {
        const normalizedUsername = username.trim().toLowerCase();
        return (
          [...users.values()].find((item) => item.username.toLowerCase() === normalizedUsername) ??
          null
        );
      },
      async upsert(input) {
        const timestamp = now();
        const existing = users.get(input.id);
        const next: PlatformUserRecord = {
          createdAt: existing?.createdAt ?? timestamp,
          displayName: input.displayName,
          id: input.id,
          passwordHash: input.passwordHash,
          status: input.status,
          updatedAt: timestamp,
          username: input.username
        };

        users.set(next.id, next);
        return next;
      }
    }
  };
}
