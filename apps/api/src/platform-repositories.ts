import type { UserRole } from "@yabil/domain";

import type {
  PlatformCompanyMembershipView,
  PlatformCompanyRecord,
  PlatformSessionRecord,
  PlatformUserCompanyRecord,
  PlatformUserRecord
} from "./platform-types.js";

export interface PlatformUserRepository {
  count(): Promise<number>;
  getById(userId: string): Promise<PlatformUserRecord | null>;
  getByUsername(username: string): Promise<PlatformUserRecord | null>;
  upsert(input: {
    displayName: string;
    id: string;
    passwordHash: string;
    status: PlatformUserRecord["status"];
    username: string;
  }): Promise<PlatformUserRecord>;
}

export interface PlatformCompanyRepository {
  count(): Promise<number>;
  getById(companyId: string): Promise<PlatformCompanyRecord | null>;
  listForUser(userId: string): Promise<PlatformCompanyMembershipView[]>;
  upsert(input: {
    databaseName: string;
    id: string;
    name: string;
  }): Promise<PlatformCompanyRecord>;
}

export interface PlatformUserCompanyRepository {
  getUserCompany(userId: string, companyId: string): Promise<PlatformUserCompanyRecord | null>;
  upsert(input: {
    companyId: string;
    id: string;
    role: UserRole;
    userId: string;
  }): Promise<PlatformUserCompanyRecord>;
}

export interface PlatformSessionRepository {
  create(input: {
    activeCompanyId: string | null;
    expiresAt: string;
    id: string;
    refreshTokenHash: string;
    userId: string;
  }): Promise<PlatformSessionRecord>;
  getById(sessionId: string): Promise<PlatformSessionRecord | null>;
  revoke(sessionId: string, revokedAt: string): Promise<PlatformSessionRecord | null>;
  update(
    sessionId: string,
    input: {
      activeCompanyId?: string | null;
      expiresAt?: string;
      refreshTokenHash?: string;
      revokedAt?: string | null;
    }
  ): Promise<PlatformSessionRecord | null>;
}

export interface PlatformRepositoryBundle {
  companies: PlatformCompanyRepository;
  sessions: PlatformSessionRepository;
  userCompanies: PlatformUserCompanyRepository;
  users: PlatformUserRepository;
}
