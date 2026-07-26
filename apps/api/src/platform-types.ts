import type { StockPermission, UserRole } from "@yabil/domain";

export type PlatformUserStatus = "active" | "inactive";

export interface PlatformUserRecord {
  createdAt: string;
  displayName: string;
  id: string;
  passwordHash: string;
  status: PlatformUserStatus;
  updatedAt: string;
  username: string;
}

export interface PlatformCompanyRecord {
  createdAt: string;
  databaseName: string;
  id: string;
  name: string;
  updatedAt: string;
}

export interface PlatformUserCompanyRecord {
  companyId: string;
  createdAt: string;
  id: string;
  role: UserRole;
  updatedAt: string;
  userId: string;
}

export interface PlatformSessionRecord {
  activeCompanyId: string | null;
  createdAt: string;
  expiresAt: string;
  id: string;
  refreshTokenHash: string;
  revokedAt: string | null;
  updatedAt: string;
  userId: string;
}

export interface PlatformCompanyMembershipView {
  companyId: string;
  companyName: string;
  permissions?: StockPermission[];
  role: UserRole;
}
