import { companyContextHeadersSchema } from "@yabil/contracts";
import { ForbiddenError, UnauthorizedError, type UserRole } from "@yabil/domain";
import type { FastifyRequest } from "fastify";

import type { AuthService } from "./auth-service.js";

export interface RequestContext {
  companyId: string;
  role: UserRole;
}

export interface RequestAuthContext {
  activeCompanyId: string | null;
  displayName: string;
  role: UserRole | null;
  sessionId: string;
  userId: string;
  username: string;
}

declare module "fastify" {
  interface FastifyRequest {
    auth: RequestAuthContext | null;
    context: RequestContext;
  }
}

export async function resolveRequestAuth(
  request: FastifyRequest,
  options: {
    allowLegacyContextHeaders: boolean;
    authService: AuthService;
  }
): Promise<RequestAuthContext | null> {
  const authorization = request.headers.authorization;

  if (authorization?.startsWith("Bearer ")) {
    const authenticated = await options.authService.authenticateAccessToken(
      authorization.slice("Bearer ".length)
    );

    return {
      activeCompanyId: authenticated.session.activeCompanyId,
      displayName: authenticated.session.user.displayName,
      role: authenticated.session.activeRole,
      sessionId: authenticated.payload.sessionId,
      userId: authenticated.session.user.id,
      username: authenticated.session.user.username
    };
  }

  if (!options.allowLegacyContextHeaders) {
    return null;
  }

  const headers = companyContextHeadersSchema.parse({
    "x-company-id": request.headers["x-company-id"],
    "x-user-role": request.headers["x-user-role"]
  });

  return {
    activeCompanyId: headers["x-company-id"],
    displayName: "Legacy Context User",
    role: headers["x-user-role"] ?? "admin",
    sessionId: "legacy-session",
    userId: "legacy-user",
    username: "legacy"
  };
}

export function requireAuthenticatedRequest(
  request: FastifyRequest
): asserts request is FastifyRequest & { auth: RequestAuthContext } {
  if (!request.auth) {
    throw new UnauthorizedError("Login is required before using this endpoint.");
  }
}

export function resolveCompanyRequestContext(request: FastifyRequest): RequestContext {
  requireAuthenticatedRequest(request);

  if (!request.auth.activeCompanyId || !request.auth.role) {
    throw new ForbiddenError("Select a company before using company-scoped endpoints.");
  }

  return {
    companyId: request.auth.activeCompanyId,
    role: request.auth.role
  };
}
