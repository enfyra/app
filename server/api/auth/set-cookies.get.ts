import { buildForwardedHeaders } from "~/utils/enfyra/server/forwardedHeaders";
import {
  createError,
  defineEventHandler,
  getQuery,
  sendRedirect,
} from "h3";
import {
  buildUrlWithQuery,
  requireValidOAuthState,
  requireValidRedirectUrl,
} from "../../utils/oauth";
import { consumeOAuthBrowserBinding } from "../../utils/oauth-browser-state";
import { setAuthCookies } from "../../utils/auth-cookies";

export default defineEventHandler(async (event) => {
  const config = useRuntimeConfig(event);
  const query = getQuery(event);
  const redirect = consumeOAuthBrowserBinding(
    event,
    await requireValidRedirectUrl(query.redirect, event),
  );
  const state = requireValidOAuthState(query.state);
  const error =
    typeof query.error === "string" && query.error.length > 0
      ? query.error
      : undefined;

  if (error) {
    return sendRedirect(
      event,
      buildUrlWithQuery(redirect, { error, state }),
      302
    );
  }

  const code = typeof query.code === "string" ? query.code : "";

  if (!code) {
    throw createError({
      statusCode: 400,
      statusMessage: "OAuth callback is missing exchange code",
    });
  }

  const apiUrl = config.public.apiUrl;
  if (!apiUrl) {
    throw createError({
      statusCode: 500,
      statusMessage: "API URL not configured",
    });
  }

  let tokens: {
    accessToken: string;
    refreshToken: string;
    expTime: number | string;
  };
  try {
    tokens = await $fetch<{
      accessToken: string;
      refreshToken: string;
      expTime: number | string;
    }>("/auth/oauth/exchange", {
      baseURL: apiUrl,
      method: "POST",
      body: { code },
      headers: buildForwardedHeaders(event.node.req),
    });
  } catch (err: any) {
    const msg =
      err?.data?.message ||
      err?.statusMessage ||
      err?.message ||
      "OAuth exchange failed";
    return sendRedirect(
      event,
      buildUrlWithQuery(redirect, { error: String(msg), state }),
      302,
    );
  }

  const accessToken = tokens.accessToken;
  const refreshToken = tokens.refreshToken;
  const expTime = String(tokens.expTime);

  if (!accessToken || !refreshToken || !expTime) {
    throw createError({
      statusCode: 502,
      statusMessage: "OAuth exchange did not return tokens",
    });
  }

  setAuthCookies(event, { accessToken, refreshToken, expTime });

  return sendRedirect(event, buildUrlWithQuery(redirect, { state }), 302);
});
