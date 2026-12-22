import { createError, type H3Event } from "h3";
import { getValidatedAuthOrigins } from './auth-origins';
import { getAppRequestOrigin } from '~/utils/enfyra/server/requestOrigin';

const MAX_OAUTH_STATE_LENGTH = 4096;

export async function requireValidRedirectUrl(
  value: unknown,
  event?: H3Event
) {
  if (typeof value !== "string" || value.length === 0) {
    throw createError({
      statusCode: 400,
      statusMessage: "Redirect URL is required",
    });
  }

  let parsed: URL;
  try {
    parsed = new URL(value);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      throw new Error("invalid protocol");
    }
    if (!parsed.origin) {
      throw new Error("missing origin");
    }
  } catch {
    throw createError({
      statusCode: 400,
      statusMessage: "Redirect URL must be an absolute http(s) URL",
    });
  }

  if (event && parsed.origin === getAppRequestOrigin(event.node.req)) {
    return parsed.toString();
  }

  const authOrigins = await getValidatedAuthOrigins();
  if (!authOrigins.loaded || !authOrigins.origins.includes(parsed.origin)) {
    throw createError({
      statusCode: 403,
      statusMessage: "Redirect origin is not allowed",
    });
  }

  return parsed.toString();
}

export async function requireValidPostLoginRedirectUrl(
  value: unknown,
  event: H3Event,
) {
  if (value === undefined || value === null || value === "") {
    return undefined;
  }
  if (typeof value !== "string") {
    throw createError({
      statusCode: 400,
      statusMessage: "Redirect URL must be a string",
    });
  }

  let redirect: string;
  try {
    redirect = new URL(value, getNuxtAppOrigin(event)).toString();
  } catch {
    throw createError({
      statusCode: 400,
      statusMessage: "Redirect URL is invalid",
    });
  }

  return requireValidRedirectUrl(redirect, event);
}

export function requireValidOAuthState(value: unknown) {
  if (value === undefined) {
    return undefined;
  }

  if (typeof value !== "string" || value.length > MAX_OAUTH_STATE_LENGTH) {
    throw createError({
      statusCode: 400,
      statusMessage: "OAuth state must be a string no longer than 4096 characters",
    });
  }

  return value;
}

export function requireValidCookieBridgePrefix(value: unknown) {
  if (value === undefined || value === null || value === "") {
    return undefined;
  }

  if (typeof value !== "string") {
    throw createError({
      statusCode: 400,
      statusMessage: "Cookie bridge prefix must be a string",
    });
  }

  const beforeQuery = value.trim().split(/[?#]/)[0] || "";
  const segments = beforeQuery
    .split("/")
    .map((s) => s.trim())
    .filter(Boolean);
  if (
    segments.length === 0 ||
    segments.length > 8 ||
    segments.some(
      (s) => s === "." || s === ".." || s.includes("..") || !/^[A-Za-z0-9._-]+$/.test(s),
    )
  ) {
    throw createError({
      statusCode: 400,
      statusMessage: "Cookie bridge prefix is invalid",
    });
  }

  return `/${segments.join("/")}`;
}

export function getNuxtAppOrigin(event: H3Event) {
  const origin = getAppRequestOrigin(event.node.req);
  if (!origin) {
    throw createError({ statusCode: 400, statusMessage: 'Invalid app request origin' });
  }
  return origin;
}

export function buildUrlWithQuery(
  base: string,
  params: Record<string, string | undefined>
) {
  const url = new URL(base);

  for (const [key, value] of Object.entries(params)) {
    if (typeof value === "string" && value.length > 0) {
      url.searchParams.set(key, value);
    }
  }

  return url.toString();
}
