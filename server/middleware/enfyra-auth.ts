import { defineEventHandler, getCookie, getHeader } from "h3";
import {
  isAccessTokenExpired,
  validateTokens,
  refreshAccessToken,
} from "~/utils/enfyra/server/refreshToken";
import { clearAuthCookies } from "~/utils/enfyra/server/authCookies";
import { isSameAppOrigin } from "~/utils/enfyra/server/requestOrigin";
import { isInvalidRefreshSessionError } from "~/utils/enfyra/server/sessionExpiry";
import { ACCESS_TOKEN_KEY, REFRESH_TOKEN_KEY } from "~/constants/enfyra";
import { getValidatedOrigins } from "./cors";
import { isSocketBridgeOriginAllowed } from "../utils/socket-bridge-policy";

function isSocketBridgePath(path: string): boolean {
  return path === "/ws/socket.io" || path.startsWith("/ws/socket.io/");
}

function isInitialSocketPollingHandshake(method: string, url: string): boolean {
  if (method !== "GET") return false;
  const queryIndex = url.indexOf("?");
  if (queryIndex === -1) return false;
  const params = new URLSearchParams(url.slice(queryIndex + 1));
  return params.get("transport") === "polling" && !params.has("sid");
}

export default defineEventHandler(async (event) => {
  const url = event.node.req.url || "";
  const path = url.split("?")[0] || "";
  if (!/^\/(api|assets|ws)(\/|$)/.test(path)) return;

  const isSocketBridge = isSocketBridgePath(path);
  if (isSocketBridge) {
    if (!isInitialSocketPollingHandshake(event.method, url)) {
      return;
    }
    const patHeader = getHeader(event, "x-enfyra-pat");
    if (patHeader?.startsWith("efy_pat_")) {
      return;
    }
    const origin = getHeader(event, "origin");
    if (origin && !isSameAppOrigin(event.node.req)) {
      try {
        const cors = await getValidatedOrigins();
        if (!isSocketBridgeOriginAllowed(origin, cors)) {
          return;
        }
      } catch {
        return;
      }
    }
  }

  const loginPath = "/api/login";
  const logoutPath = "/api/logout";
  const oauthBridgePattern = /^\/api\/auth\/(?:google|facebook|github)(?:\/callback)?$/;

  if (
    path === loginPath ||
    path === logoutPath ||
    path === "/api/auth/set-cookies" ||
    oauthBridgePattern.test(path)
  ) {
    return;
  }

  const authHeader = getHeader(event, "authorization");
  if (authHeader?.startsWith("Bearer ")) {
    event.context.proxyHeaders = event.context.proxyHeaders || {};
    event.context.proxyHeaders.authorization = authHeader;
    return;
  }

  const { accessToken, needsRefresh } = validateTokens(event);

  let currentAccessToken: string | null = accessToken;

  if (needsRefresh) {
    const refreshToken = getCookie(event, REFRESH_TOKEN_KEY);
    if (refreshToken) {
      try {
        const config = useRuntimeConfig();
        const apiUrl = config.public?.apiUrl;
        if (apiUrl) {
          currentAccessToken = await refreshAccessToken(
            event,
            refreshToken,
            apiUrl
          );
        }
      } catch (error) {
        if (isInvalidRefreshSessionError(error)) {
          clearAuthCookies(event);
        } else if (isSocketBridge) {
          const rawAccessToken = getCookie(event, ACCESS_TOKEN_KEY);
          if (!rawAccessToken || isAccessTokenExpired(rawAccessToken)) {
            event.context.socketAuthRefreshTransientFailure = true;
          }
        }
        currentAccessToken = null;
      }
    }
  }

  if (currentAccessToken) {
    event.context.proxyHeaders = event.context.proxyHeaders || {};
    event.context.proxyHeaders.authorization = `Bearer ${currentAccessToken}`;
  }
});
