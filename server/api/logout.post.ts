import { buildForwardedHeaders } from "~/utils/enfyra/server/forwardedHeaders";
import { clearAuthCookies } from "~/utils/enfyra/server/authCookies";
import { clearRefreshCache } from "~/utils/enfyra/server/refreshToken";
import { defineEventHandler, getHeader, getCookie } from "h3";
import { $fetch } from "ofetch";
import { REFRESH_TOKEN_KEY } from "~/constants/enfyra";
import { normalizeUrl } from "~/utils/api/url";

export default defineEventHandler(async (event) => {
  const config = useRuntimeConfig();
  const apiUrl = config.public.apiUrl;

  const refreshToken = getCookie(event, REFRESH_TOKEN_KEY);

  try {
    const result = await $fetch(normalizeUrl(apiUrl, "/auth/logout"), {
      method: "POST",
      headers: {
        ...buildForwardedHeaders(event.node.req),
        cookie: getHeader(event, "cookie") || "",
        authorization: event.context.proxyHeaders?.authorization,
      },
      body: {
        refreshToken,
      },
    });

    clearRefreshCache(refreshToken);
    clearAuthCookies(event);

    return result;
  } catch (err: any) {
    clearRefreshCache(refreshToken);
    clearAuthCookies(event);

    return { success: false, message: "Logout completed locally" };
  }
});
