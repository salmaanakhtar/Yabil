import { companyContextHeadersSchema } from "@yabil/contracts";
import type { UserRole } from "@yabil/domain";
import type { FastifyRequest } from "fastify";

export interface RequestContext {
  companyId: string;
  role: UserRole;
}

declare module "fastify" {
  interface FastifyRequest {
    context: RequestContext;
  }
}

export function resolveRequestContext(request: FastifyRequest): RequestContext {
  const headers = companyContextHeadersSchema.parse({
    "x-company-id": request.headers["x-company-id"],
    "x-user-role": request.headers["x-user-role"]
  });

  return {
    companyId: headers["x-company-id"],
    role: headers["x-user-role"] ?? "admin"
  };
}
