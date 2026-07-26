import {
  refreshSessionInputSchema,
  refreshSessionResponseSchema
} from "@yabil/contracts";
import { z } from "zod";

import { getStoredAuthSession, setStoredAuthSession } from "./auth-session";
import { appConfig } from "./config";

const apiErrorSchema = z.object({
  error: z.string(),
  message: z.string()
});

let refreshPromise: Promise<string | null> | null = null;

export async function requestPublicJson<TOutput>(
  path: string,
  init: RequestInit,
  schema: z.ZodType<TOutput>
): Promise<TOutput> {
  return sendRequest(path, init, schema, {
    requireAuth: false
  });
}

export async function requestAuthenticatedJson<TOutput>(
  path: string,
  init: RequestInit,
  schema: z.ZodType<TOutput>,
  options?: {
    allowRefresh?: boolean;
  }
): Promise<TOutput> {
  return sendRequest(path, init, schema, {
    allowRefresh: options?.allowRefresh ?? true,
    requireAuth: true
  });
}

async function sendRequest<TOutput>(
  path: string,
  init: RequestInit,
  schema: z.ZodType<TOutput>,
  options: {
    allowRefresh?: boolean;
    requireAuth: boolean;
  }
): Promise<TOutput> {
  const stored = getStoredAuthSession();

  if (options.requireAuth && !stored?.accessToken) {
    throw new Error("Your session has expired. Please sign in again.");
  }

  const response = await fetch(`${appConfig.apiBaseUrl}${path}`, {
    ...init,
    headers: buildHeaders(init, options.requireAuth ? stored?.accessToken ?? null : null)
  });

  if (response.status === 401 && options.requireAuth && options.allowRefresh) {
    const nextAccessToken = await refreshAccessToken();

    if (nextAccessToken) {
      const retryResponse = await fetch(`${appConfig.apiBaseUrl}${path}`, {
        ...init,
        headers: buildHeaders(init, nextAccessToken)
      });

      return parseResponse(retryResponse, schema);
    }
  }

  return parseResponse(response, schema);
}

function buildHeaders(init: RequestInit, accessToken: string | null) {
  const nextHeaders = new Headers(init.headers);

  if (init.body !== undefined && init.body !== null && !nextHeaders.has("Content-Type")) {
    nextHeaders.set("Content-Type", "application/json");
  }

  if (accessToken) {
    nextHeaders.set("Authorization", `Bearer ${accessToken}`);
  }

  return nextHeaders;
}

async function parseResponse<TOutput>(
  response: Response,
  schema: z.ZodType<TOutput>
): Promise<TOutput> {
  if (!response.ok) {
    const payload = await response.json().catch(() => null);

    if (payload) {
      const parsedError = apiErrorSchema.safeParse(payload);

      if (parsedError.success) {
        throw new Error(parsedError.data.message);
      }
    }

    throw new Error(`Request failed with status ${response.status}.`);
  }

  const payload = await response.json();
  return schema.parse(payload);
}

export async function refreshAccessToken(): Promise<string | null> {
  if (refreshPromise) {
    return refreshPromise;
  }

  const stored = getStoredAuthSession();

  if (!stored?.refreshToken) {
    setStoredAuthSession(null);
    return null;
  }

  refreshPromise = (async () => {
    try {
      const response = await fetch(`${appConfig.apiBaseUrl}/session/refresh`, {
        body: JSON.stringify(
          refreshSessionInputSchema.parse({
            refreshToken: stored.refreshToken
          })
        ),
        headers: {
          "Content-Type": "application/json"
        },
        method: "POST"
      });

      const parsed = await parseResponse(response, refreshSessionResponseSchema);
      setStoredAuthSession(parsed);
      return parsed.accessToken;
    } catch {
      setStoredAuthSession(null);
      return null;
    } finally {
      refreshPromise = null;
    }
  })();

  return refreshPromise;
}
