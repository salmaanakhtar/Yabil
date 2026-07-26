import { type FastifyInstance } from "fastify";

import { buildServer } from "./app.js";
import { AuthService } from "./auth-service.js";
import { readApiRuntimeConfig, type ApiRuntimeConfig } from "./config.js";
import { PlatformSetupService } from "./platform-setup-service.js";
import {
  createRepositoryRuntime,
  type RepositoryRuntime
} from "./repository-bundle-factory.js";

export interface ApiAppRuntime {
  close(): Promise<void>;
  config: ApiRuntimeConfig;
  driver: RepositoryRuntime["driver"];
  server: FastifyInstance;
}

export async function createApiAppRuntime(
  env: NodeJS.ProcessEnv = process.env
): Promise<ApiAppRuntime> {
  const config = readApiRuntimeConfig(env);
  const repositoryRuntime = await createRepositoryRuntime(config);
  const authService = new AuthService({
    accessTokenTtlSeconds: config.authAccessTokenTtlSeconds,
    jwtSecret: config.authJwtSecret,
    refreshTokenTtlDays: config.authRefreshTokenTtlDays,
    repositories: repositoryRuntime.platformRepositories
  });
  const setupService = new PlatformSetupService(repositoryRuntime.platformRepositories);
  const server = buildServer({
    allowLegacyContextHeaders: config.allowLegacyContextHeaders,
    allowedOrigins: config.allowedOrigins,
    authService,
    setupService,
    repositories: repositoryRuntime.stockRepositories
  });

  return {
    async close() {
      await server.close();
      await repositoryRuntime.close();
    },
    config,
    driver: repositoryRuntime.driver,
    server
  };
}
