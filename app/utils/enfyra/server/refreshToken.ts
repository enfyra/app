import { buildForwardedHeaders } from "./forwardedHeaders";
import { parseCookies, type H3Event } from "h3";
import { $fetch } from "ofetch";
import { ACCESS_TOKEN_KEY, REFRESH_TOKEN_KEY } from "~/constants/enfyra";
import { normalizeUrl } from "~/utils/api/url";
import { setAuthCookies } from "~/utils/enfyra/server/authCookies";

interface TokenValidationResult {
  accessToken: string | null;
  refreshToken: string | null;
  needsRefresh: boolean;
}

interface RefreshTokenResponse {
  accessToken: string;
  refreshToken: string;
  expTime: number;
}

const ACCESS_TOKEN_REFRESH_LEEWAY_MS = 30_000;
const REFRESH_FETCH_TIMEOUT_MS = 10_000;
const REFRESH_RESULT_TTL_MS = 10_000;
const MAX_REFRESH_RESULTS = 256;
const MAX_JWT_EXP_CACHE = 512;
const jwtExpCache = new Map<string, number | null>();
const refreshRequests = new Map<string, Promise<RefreshTokenResponse>>();
const refreshResults = new Map<
  string,
  { response: RefreshTokenResponse; expiresAt: number }
>();

export function clearRefreshCache(refreshToken?: string): void {
  if (!refreshToken) {
    refreshResults.clear();
    return;
  }
  refreshResults.delete(refreshToken);
  for (const [key, entry] of refreshResults.entries()) {
    if (entry.response.refreshToken === refreshToken) {
      refreshResults.delete(key);
    }
  }
}

function getCachedRefreshResult(refreshToken: string): RefreshTokenResponse | null {
  const entry = refreshResults.get(refreshToken);
  if (!entry) return null;
  if (Date.now() >= entry.expiresAt) {
    refreshResults.delete(refreshToken);
    return null;
  }
  return entry.response;
}

function cacheRefreshResult(
  refreshToken: string,
  response: RefreshTokenResponse
): void {
  if (refreshResults.size >= MAX_REFRESH_RESULTS) {
    const oldestKey = refreshResults.keys().next().value;
    if (oldestKey !== undefined) refreshResults.delete(oldestKey);
  }
  refreshResults.set(refreshToken, {
    response,
    expiresAt: Date.now() + REFRESH_RESULT_TTL_MS,
  });
}

function getJwtExpMs(token: string): number | null {
  if (jwtExpCache.has(token)) {
    const cached = jwtExpCache.get(token) ?? null;
    jwtExpCache.delete(token);
    jwtExpCache.set(token, cached);
    return cached;
  }
  const decoded = decodeJWT(token);
  const expMs = decoded?.exp ? decoded.exp * 1000 : null;
  if (jwtExpCache.size >= MAX_JWT_EXP_CACHE) {
    const oldestKey = jwtExpCache.keys().next().value;
    if (oldestKey !== undefined) jwtExpCache.delete(oldestKey);
  }
  jwtExpCache.set(token, expMs);
  return expMs;
}

export function decodeJWT(token: string): any {
  try {
    const parts = token.split(".");
    if (parts.length !== 3) {
      return null;
    }

    const payload = parts[1] || "";
    const decodedPayload = Buffer.from(payload, "base64url").toString("utf-8");
    return JSON.parse(decodedPayload);
  } catch (error) {
    console.warn("Failed to decode JWT:", error);
    return null;
  }
}

export function isAccessTokenExpired(accessToken: string): boolean {
  const expirationTime = getJwtExpMs(accessToken);
  if (expirationTime === null) {
    return true;
  }
  return Date.now() >= expirationTime;
}

export function shouldRefreshAccessToken(accessToken: string): boolean {
  const expirationTime = getJwtExpMs(accessToken);
  if (expirationTime === null) {
    return true;
  }
  return Date.now() >= expirationTime - ACCESS_TOKEN_REFRESH_LEEWAY_MS;
}

export function validateTokens(event: H3Event): TokenValidationResult {
  if (!event.node?.req?.headers?.cookie) {
    return { accessToken: null, refreshToken: null, needsRefresh: false };
  }
  const cookies = parseCookies(event);
  const accessToken = cookies[ACCESS_TOKEN_KEY] ?? null;
  const refreshToken = cookies[REFRESH_TOKEN_KEY] ?? null;
  const accessNeedsRefresh = !accessToken || shouldRefreshAccessToken(accessToken);

  if (accessToken && !accessNeedsRefresh) {
    return { accessToken, refreshToken, needsRefresh: false };
  }
  if (refreshToken && accessNeedsRefresh) {
    return { accessToken: null, refreshToken, needsRefresh: true };
  }

  return { accessToken: null, refreshToken, needsRefresh: false };
}

export async function refreshAccessToken(
  event: H3Event,
  refreshToken: string,
  apiUrl: string
): Promise<string> {
  try {
    const cached = getCachedRefreshResult(refreshToken);
    if (cached) {
      setRefreshedAuthCookies(event, cached);
      return cached.accessToken;
    }

    let refreshRequest = refreshRequests.get(refreshToken);
    if (!refreshRequest) {
      refreshRequest = (async () => {
        try {
          const res = await $fetch<RefreshTokenResponse>(
            normalizeUrl(apiUrl, "/auth/refresh-token"),
            {
              method: "POST",
              body: { refreshToken },
              headers: buildForwardedHeaders(event.node.req),
              timeout: REFRESH_FETCH_TIMEOUT_MS,
            }
          );
          cacheRefreshResult(refreshToken, res);
          return res;
        } finally {
          refreshRequests.delete(refreshToken);
        }
      })();
      refreshRequests.set(refreshToken, refreshRequest);
    }

    const response = await refreshRequest;

    setRefreshedAuthCookies(event, response);

    return response.accessToken;
  } catch (error) {
    console.warn("Token refresh failed:", error);
    throw error;
  }
}

function setRefreshedAuthCookies(
  event: H3Event,
  response: RefreshTokenResponse
) {
  setAuthCookies(event, response);
}
