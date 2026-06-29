import bcrypt from "bcryptjs";

import type { ApiRuntimeConfig } from "./config.js";
import type { PlatformRepositoryBundle } from "./platform-repositories.js";

export interface DemoCompanySeed {
  databaseName: string;
  id: string;
  name: string;
}

export interface DemoAuthSeedResult {
  adminUsername: string;
  companies: DemoCompanySeed[];
  standardUsername: string;
}

export async function seedDemoAuthData(
  repositories: PlatformRepositoryBundle,
  config: ApiRuntimeConfig
): Promise<DemoAuthSeedResult> {
  const companies: DemoCompanySeed[] = [
    {
      databaseName: config.defaultCompanyDatabaseName,
      id: config.defaultCompanyId,
      name: config.defaultCompanyName
    },
    {
      databaseName: `${config.defaultCompanyDatabaseName}_trade`,
      id: `${config.defaultCompanyId}-trade`,
      name: `${config.defaultCompanyName} Trade`
    }
  ];
  const [primaryCompany, tradeCompany] = companies;

  for (const company of companies) {
    await repositories.companies.upsert(company);
  }

  const [adminPasswordHash, standardPasswordHash] = await Promise.all([
    bcrypt.hash(config.demoAdminPassword, 10),
    bcrypt.hash(config.demoStandardPassword, 10)
  ]);

  const adminUser = await repositories.users.upsert({
    displayName: "Demo Admin",
    id: "demo-user-admin",
    passwordHash: adminPasswordHash,
    status: "active",
    username: config.demoAdminUsername.trim().toLowerCase()
  });

  const standardUser = await repositories.users.upsert({
    displayName: "Demo Viewer",
    id: "demo-user-viewer",
    passwordHash: standardPasswordHash,
    status: "active",
    username: config.demoStandardUsername.trim().toLowerCase()
  });

  await repositories.userCompanies.upsert({
    companyId: primaryCompany!.id,
    id: "membership-admin-primary",
    role: "admin",
    userId: adminUser.id
  });
  await repositories.userCompanies.upsert({
    companyId: tradeCompany!.id,
    id: "membership-admin-trade",
    role: "admin",
    userId: adminUser.id
  });
  await repositories.userCompanies.upsert({
    companyId: primaryCompany!.id,
    id: "membership-viewer-primary",
    role: "standard_user",
    userId: standardUser.id
  });

  return {
    adminUsername: adminUser.username,
    companies,
    standardUsername: standardUser.username
  };
}
