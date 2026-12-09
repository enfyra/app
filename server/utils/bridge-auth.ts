import { createError, getHeader, type H3Event } from "h3";
import { buildForwardedHeaders } from "~/utils/enfyra/server/forwardedHeaders";

const BRIDGE_AUTH_TIMEOUT_MS = 5_000;

export async function requireBridgeAuth(event: H3Event): Promise<void> {
  const authorization =
    (event.context.proxyHeaders as Record<string, string> | undefined)?.authorization ||
    getHeader(event, "authorization");
  const pat = getHeader(event, "x-enfyra-pat");
  const hasBearer = typeof authorization === "string" && authorization.startsWith("Bearer ");
  const hasPat = typeof pat === "string" && pat.startsWith("efy_pat_");

  if (!hasBearer && !hasPat) {
    throw createError({
      statusCode: 401,
      statusMessage: "Authentication required",
    });
  }

  const config = useRuntimeConfig();
  const apiUrl = String(config.public?.apiUrl ?? "").replace(/\/+$/, "");
  if (!apiUrl) {
    throw createError({
      statusCode: 500,
      statusMessage: "API URL not configured",
    });
  }

  const headers: Record<string, string> = {
    accept: "application/json",
    ...buildForwardedHeaders(event.node.req),
  };
  if (hasBearer) headers.authorization = authorization;
  if (hasPat) headers["x-enfyra-pat"] = pat;

  let response: Response;
  try {
    response = await fetch(`${apiUrl}/me?fields=id`, {
      method: "GET",
      headers,
      redirect: "manual",
      signal: AbortSignal.timeout(BRIDGE_AUTH_TIMEOUT_MS),
    });
  } catch {
    throw createError({
      statusCode: 503,
      statusMessage: "Authentication service unavailable",
    });
  }

  if (response.status === 401 || response.status === 403) {
    await response.body?.cancel();
    throw createError({
      statusCode: response.status,
      statusMessage: response.status === 403 ? "Forbidden" : "Authentication required",
    });
  }

  if (!response.ok) {
    await response.body?.cancel();
    throw createError({
      statusCode: 503,
      statusMessage: "Authentication service unavailable",
    });
  }

  await response.body?.cancel();
}
