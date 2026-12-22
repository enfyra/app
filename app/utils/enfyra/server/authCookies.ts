import { deleteCookie, setCookie, type H3Event } from "h3";
import {
  ACCESS_TOKEN_KEY,
  EXP_TIME_KEY,
  REFRESH_TOKEN_KEY,
} from "~/constants/enfyra";
import { getAppRequestOrigin } from "./requestOrigin";

export type AuthCookiePayload = {
  accessToken: string;
  refreshToken: string;
  expTime: string | number;
};

type AuthCookieOptions = {
  httpOnly: true;
  secure: boolean;
  sameSite: "lax";
  path: "/";
  maxAge?: number;
  expires?: Date;
};

export function setAuthCookies(
  event: H3Event,
  { accessToken, refreshToken, expTime }: AuthCookiePayload
) {
  const accessMaxAge = getEpochMsCookieMaxAge(expTime) ?? getJwtCookieMaxAge(accessToken);
  const refreshMaxAge = getJwtCookieMaxAge(refreshToken);
  const secure = isSecureAuthCookieRequest(event);

  setCookie(
    event,
    ACCESS_TOKEN_KEY,
    accessToken,
    createCookieOptions(secure, accessMaxAge)
  );
  setCookie(
    event,
    REFRESH_TOKEN_KEY,
    refreshToken,
    createCookieOptions(secure, refreshMaxAge)
  );
  setCookie(
    event,
    EXP_TIME_KEY,
    String(expTime),
    createCookieOptions(secure, refreshMaxAge ?? accessMaxAge)
  );
}

export function clearAuthCookies(event: H3Event) {
  const secure = isSecureAuthCookieRequest(event);
  for (const name of [ACCESS_TOKEN_KEY, REFRESH_TOKEN_KEY, EXP_TIME_KEY]) {
    deleteCookie(event, name, createCookieOptions(secure));
  }
}

export function getJwtCookieMaxAge(token: string): number | undefined {
  try {
    const payload = JSON.parse(
      Buffer.from(token.split(".")[1] || "", "base64url").toString("utf-8")
    );
    if (typeof payload.exp !== "number") return undefined;
    return getEpochMsCookieMaxAge(payload.exp * 1000);
  } catch {
    return undefined;
  }
}

function getEpochMsCookieMaxAge(expTime: string | number): number | undefined {
  const expiresAt = Number(expTime);
  if (!Number.isFinite(expiresAt)) return undefined;
  const maxAge = Math.floor((expiresAt - Date.now()) / 1000);
  return Math.max(0, maxAge);
}

function isSecureAuthCookieRequest(event: H3Event): boolean {
  const origin = event?.node?.req ? getAppRequestOrigin(event.node.req) : null;
  if (origin) {
    return origin.startsWith("https://");
  }
  return !import.meta.dev;
}

function createCookieOptions(secure: boolean, maxAge?: number): AuthCookieOptions {
  const options: AuthCookieOptions = {
    httpOnly: true,
    secure,
    sameSite: "lax",
    path: "/",
  };

  if (maxAge !== undefined) {
    options.maxAge = maxAge;
    options.expires = new Date(Date.now() + maxAge * 1000);
  }

  return options;
}
