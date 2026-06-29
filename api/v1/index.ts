import { type IncomingMessage, type ServerResponse } from "node:http";
import type { ApiAppRuntime } from "../../apps/api/src/runtime.js";

let runtimePromise: Promise<ApiAppRuntime> | null = null;

export default async function handler(
  request: IncomingMessage,
  response: ServerResponse
) {
  try {
    const runtime = await getRuntime();
    await runtime.server.ready();
    request.url = normalizeRequestUrl(request.url ?? "/api/v1/index");
    runtime.server.server.emit("request", request, response);
  } catch (error) {
    runtimePromise = null;
    response.statusCode = 500;
    response.setHeader("content-type", "application/json");
    response.end(
      JSON.stringify({
        error: "internal_server_error",
        message: error instanceof Error ? error.message : "Failed to initialize the Yabil API."
      })
    );
  }
}

async function getRuntime() {
  runtimePromise ??= import("../../apps/api/src/runtime.js").then(({ createApiAppRuntime }) =>
    createApiAppRuntime()
  );
  return runtimePromise;
}

function normalizeRequestUrl(url: string): string {
  const parsed = new URL(url, "http://localhost");
  const route = parsed.searchParams.get("route");

  parsed.searchParams.delete("route");

  if (!route) {
    if (parsed.pathname === "/api/v1/index") {
      return "/api/v1";
    }

    return buildUrl(parsed.pathname, parsed.searchParams);
  }

  if (route === "__health__") {
    return buildUrl("/health", parsed.searchParams);
  }

  return buildUrl(`/api/v1/${route}`, parsed.searchParams);
}

function buildUrl(pathname: string, searchParams: URLSearchParams): string {
  const query = searchParams.toString();
  return query ? `${pathname}?${query}` : pathname;
}
