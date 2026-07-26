export interface ApiRuntimeConfig {
  allowLegacyContextHeaders: boolean;
  allowedOrigins: string[];
  authAccessTokenTtlSeconds: number;
  authJwtSecret: string;
  authRefreshTokenTtlDays: number;
  defaultCompanyDatabaseName: string;
  defaultCompanyId: string;
  defaultCompanyName: string;
  demoAdminPassword: string;
  demoAdminUsername: string;
  demoStockManagerPassword: string;
  demoStockManagerUsername: string;
  demoStandardPassword: string;
  demoStandardUsername: string;
  mongodbPlatformDatabaseName: string;
  mongodbUri: string | null;
  port: number;
  seedDemoData: boolean;
}

export function readApiRuntimeConfig(env: NodeJS.ProcessEnv = process.env): ApiRuntimeConfig {
  return {
    allowLegacyContextHeaders: normalizeEnvValue(env.YABIL_ALLOW_LEGACY_CONTEXT_HEADERS) === "true",
    allowedOrigins: readListEnv(env.YABIL_ALLOWED_ORIGINS),
    authAccessTokenTtlSeconds: Number(
      normalizeEnvValue(env.YABIL_AUTH_ACCESS_TOKEN_TTL_SECONDS) ?? 900
    ),
    authJwtSecret:
      normalizeEnvValue(env.YABIL_AUTH_JWT_SECRET) ?? "yabil-dev-phase-4-secret",
    authRefreshTokenTtlDays: Number(
      normalizeEnvValue(env.YABIL_AUTH_REFRESH_TOKEN_TTL_DAYS) ?? 30
    ),
    defaultCompanyDatabaseName:
      normalizeEnvValue(env.YABIL_DEFAULT_COMPANY_DB_NAME) ?? "yabil_demo_company",
    defaultCompanyId: normalizeEnvValue(env.YABIL_DEFAULT_COMPANY_ID) ?? "demo-company",
    defaultCompanyName:
      normalizeEnvValue(env.YABIL_DEFAULT_COMPANY_NAME) ?? "Yabil Demo Company",
    demoAdminPassword:
      normalizeEnvValue(env.YABIL_DEMO_ADMIN_PASSWORD) ?? "Admin123!",
    demoAdminUsername:
      normalizeEnvValue(env.YABIL_DEMO_ADMIN_USERNAME) ?? "admin",
    demoStockManagerPassword:
      normalizeEnvValue(env.YABIL_DEMO_STOCK_MANAGER_PASSWORD) ?? "Manager123!",
    demoStockManagerUsername:
      normalizeEnvValue(env.YABIL_DEMO_STOCK_MANAGER_USERNAME) ?? "stockmanager",
    demoStandardPassword:
      normalizeEnvValue(env.YABIL_DEMO_STANDARD_PASSWORD) ?? "Viewer123!",
    demoStandardUsername:
      normalizeEnvValue(env.YABIL_DEMO_STANDARD_USERNAME) ?? "viewer",
    mongodbPlatformDatabaseName:
      normalizeEnvValue(env.MONGODB_PLATFORM_DB_NAME) ?? "yabil_platform",
    mongodbUri: normalizeEnvValue(env.MONGODB_URI) ?? null,
    port: Number(env.PORT ?? 3000),
    seedDemoData: normalizeEnvValue(env.YABIL_SEED_DEMO_DATA) === "true"
  };
}

function readListEnv(value: string | undefined): string[] {
  const normalized = normalizeEnvValue(value);

  if (!normalized) {
    return [];
  }

  return normalized
    .split(",")
    .map((entry) => entry.trim())
    .filter((entry) => entry.length > 0);
}

function normalizeEnvValue(value: string | undefined): string | undefined {
  if (value === undefined) {
    return undefined;
  }

  return value
    .replace(/\\r/g, "")
    .replace(/\\n/g, "")
    .replace(/[\r\n]/g, "")
    .trim();
}
