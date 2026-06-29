import { AuthService } from "./auth-service.js";
import { createInMemoryPlatformRepositoryBundle } from "./adapters/in-memory-platform-repositories.js";

export function createTestAuthService() {
  return new AuthService({
    accessTokenTtlSeconds: 900,
    jwtSecret: "test-phase-4-secret",
    refreshTokenTtlDays: 30,
    repositories: createInMemoryPlatformRepositoryBundle()
  });
}
