import { buildForwardedHeaders } from "~/utils/enfyra/server/forwardedHeaders";
import {
  defineEventHandler,
  readBody,
  getHeader,
  createError,
} from "h3";
import { $fetch } from "ofetch";
import { buildPackageProxyHeaders } from "~/utils/enfyra/server/packageProxy";

export default defineEventHandler(async (event) => {
  try {
    const body = await readBody(event);
    const config = useRuntimeConfig();
    const apiUrl = config.public.apiUrl;
    const headers = buildPackageProxyHeaders(
      getHeader(event, "cookie"),
      event.context.proxyHeaders?.authorization,
      getHeader(event, "x-enfyra-pat")
    );

    const finalBody = body.type === "App"
      ? { ...body, status: "installed" }
      : body;

    return await $fetch(`${apiUrl}/enfyra_package`, {
      method: "POST",
      headers: { ...headers, ...buildForwardedHeaders(event.node.req), "Content-Type": "application/json" },
      body: finalBody,
      timeout: Number(config.apiProxy?.headersTimeout) || 650000,
    });
  } catch (error: any) {
    if (error.statusCode) throw error;
    throw createError({ statusCode: 500, statusMessage: error.message || "Failed to process package definition" });
  }
});
