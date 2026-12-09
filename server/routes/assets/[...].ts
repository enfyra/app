import {
  defineEventHandler,
  setResponseHeaders,
} from "h3";
import { proxyToAPI } from "~/utils/enfyra/server/proxy";

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, PATCH, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Requested-With, X-Correlation-ID, Paddle-Signature, Range",
  "Access-Control-Max-Age": "86400",
};

export default defineEventHandler(async (event) => {
  setResponseHeaders(event, CORS_HEADERS);

  if (event.method === "OPTIONS") {
    return "";
  }

  event.context.corsOrigin = { allowed: true, corsOrigin: "*" };
  return proxyToAPI(event);
});
