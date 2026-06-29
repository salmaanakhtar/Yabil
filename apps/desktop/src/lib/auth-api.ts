import {
  authSessionResponseSchema,
  loginInputSchema,
  loginResponseSchema,
  logoutResponseSchema,
  refreshSessionInputSchema,
  selectCompanyInputSchema,
  selectCompanyResponseSchema,
  type AuthSessionDto,
  type LoginInputDto
} from "@yabil/contracts";

import { getStoredAuthSession, setStoredAuthSession } from "./auth-session";
import { requestAuthenticatedJson, requestPublicJson } from "./api-client";

export async function login(input: LoginInputDto): Promise<AuthSessionDto> {
  const response = await requestPublicJson(
    "/session/login",
    {
      body: JSON.stringify(loginInputSchema.parse(input)),
      method: "POST"
    },
    loginResponseSchema
  );

  setStoredAuthSession(response);
  return response.session;
}

export async function refreshCurrentSession(): Promise<AuthSessionDto | null> {
  const stored = getStoredAuthSession();

  if (!stored) {
    return null;
  }

  const response = await requestPublicJson(
    "/session/refresh",
    {
      body: JSON.stringify(
        refreshSessionInputSchema.parse({
          refreshToken: stored.refreshToken
        })
      ),
      method: "POST"
    },
    loginResponseSchema
  );

  setStoredAuthSession(response);
  return response.session;
}

export async function fetchCurrentSession(): Promise<AuthSessionDto> {
  const response = await requestAuthenticatedJson(
    "/session/current",
    {
      method: "GET"
    },
    authSessionResponseSchema
  );

  return response.session;
}

export async function selectCompany(companyId: string): Promise<AuthSessionDto> {
  const stored = getStoredAuthSession();

  if (!stored) {
    throw new Error("Your session has expired. Please sign in again.");
  }

  const response = await requestAuthenticatedJson(
    "/session/select-company",
    {
      body: JSON.stringify(
        selectCompanyInputSchema.parse({
          companyId
        })
      ),
      method: "POST"
    },
    selectCompanyResponseSchema
  );

  setStoredAuthSession({
    ...stored,
    accessToken: response.accessToken,
    session: response.session
  });

  return response.session;
}

export async function logout(): Promise<void> {
  try {
    await requestAuthenticatedJson(
      "/session/logout",
      {
        method: "POST"
      },
      logoutResponseSchema,
      {
        allowRefresh: false
      }
    );
  } finally {
    setStoredAuthSession(null);
  }
}
