import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import type { ReadableStream as NodeReadableStream } from "node:stream/web";
import { type H3Event, createError, getProxyRequestHeaders, getRequestHeader, readRawBody } from "h3";
import { Agent, type Dispatcher } from "undici";
import { buildForwardedHeaders } from "./forwardedHeaders";
import { isSameAppOrigin } from "./requestOrigin";
import { beginProxyDelivery, deliveryHopHeader } from "./proxyDelivery";
import { invalidateBackendReadiness } from "../../../../server/utils/backend-readiness";

const PAYLOAD_METHODS = new Set(["PATCH", "POST", "PUT", "DELETE"]);
const REQUEST_STREAM_HIGH_WATER_MARK = 256 * 1024;
const HOP_BY_HOP_HEADERS = new Set([
  "connection",
  "keep-alive",
  "transfer-encoding",
  "te",
  "trailer",
  "upgrade",
  "proxy-connection",
  "proxy-authenticate",
  "proxy-authorization",
]);

const CORS_RESPONSE_HEADERS = [
  "access-control-allow-origin",
  "access-control-allow-credentials",
  "access-control-allow-methods",
  "access-control-allow-headers",
  "access-control-expose-headers",
  "access-control-max-age",
];
const CORS_RESPONSE_HEADERS_SET = new Set(CORS_RESPONSE_HEADERS);

/**
 * The bridge owns the CORS decision. Upstream ESV applies the same contract,
 * but its headers must not overwrite the bridge's own verdict — otherwise the
 * answer would depend on which hop set the header last.
 */
function applyBridgeCorsDecision(event: H3Event): void {
  for (const name of CORS_RESPONSE_HEADERS) {
    event.node.res.removeHeader(name);
  }
  const decision = event.context.corsOrigin as
    | { allowed: boolean; corsOrigin: string | null }
    | undefined;
  if (!decision?.corsOrigin) return;
  event.node.res.setHeader("Access-Control-Allow-Origin", decision.corsOrigin);
  if (decision.corsOrigin !== "*") {
    event.node.res.setHeader("Access-Control-Allow-Credentials", "true");
  }
  event.node.res.setHeader("Vary", "Origin");
}

export function buildApiProxyTarget(baseUrl: string | undefined, rawPath: string): string {
  const base = (baseUrl || "").replace(/\/+$/, "");
  const path = rawPath.startsWith("/") ? rawPath : `/${rawPath}`;
  return `${base}${path}`;
}

const dispatchers = new Map<string, Agent>();

function getProxyDispatcher(headersTimeout: number, bodyTimeout: number): Agent {
  const key = `${headersTimeout}:${bodyTimeout}`;
  let dispatcher = dispatchers.get(key);
  if (!dispatcher) {
    dispatcher = new Agent({ headersTimeout, bodyTimeout });
    dispatchers.set(key, dispatcher);
  }
  return dispatcher;
}

function buildUpstreamHeaders(
  event: H3Event,
  targetUrl: string,
  extraHeaders: Record<string, string>,
  clientContext: string | undefined,
): Record<string, string | string[]> {
  const headers: Record<string, string | string[]> = {};
  const includeHost = targetUrl.startsWith("/");
  const inboundHeaders = getProxyRequestHeaders(event, { host: includeHost });
  for (const [key, value] of Object.entries(inboundHeaders)) {
    if (value === undefined || value === null) continue;
    const lower = key.toLowerCase();
    if (HOP_BY_HOP_HEADERS.has(lower)) continue;
    if (!includeHost && lower === "host") continue;
    headers[lower] = Array.isArray(value) ? value.map(String) : String(value);
  }
  for (const [key, value] of Object.entries(extraHeaders)) {
    if (value === undefined) continue;
    headers[key.toLowerCase()] = value;
  }
  if (isSameAppOrigin(event.node.req)) delete headers.origin;
  if (clientContext) headers["x-enfyra-client-context"] = clientContext;
  else delete headers["x-enfyra-client-context"];
  return headers;
}

async function createSafeRequestBody(event: H3Event): Promise<{
  body: Readable | Buffer | string | Uint8Array | undefined;
  cleanup: () => void;
}> {
  if (!PAYLOAD_METHODS.has(event.method)) {
    return { body: undefined, cleanup: () => {} };
  }

  const prebuiltStream =
    event.web?.request?.body ||
    (event as H3Event & { _requestBody?: ReadableStream<Uint8Array> })._requestBody;
  if (prebuiltStream) {
    return {
      body: Readable.fromWeb(prebuiltStream as NodeReadableStream<Uint8Array>),
      cleanup: () => {},
    };
  }

  const req = event.node.req;
  if ("rawBody" in req || "body" in req || "__unenv__" in req) {
    const rawBody = await readRawBody(event, false);
    if (!rawBody || rawBody.length === 0) {
      return { body: undefined, cleanup: () => {} };
    }
    return { body: rawBody, cleanup: () => {} };
  }

  if (req.readableEnded) {
    return { body: undefined, cleanup: () => {} };
  }

  let closed = false;
  let streamRef: Readable | undefined;

  const detachListeners = () => {
    req.off("data", onData);
    req.off("end", onEnd);
    req.off("error", onError);
    req.off("aborted", onAborted);
    req.off("close", onClose);
  };

  const cleanup = () => {
    if (closed) return;
    closed = true;
    detachListeners();
    if (!req.readableEnded && !req.destroyed) {
      req.pause();
    }
  };

  const onData = (chunk: Buffer | Uint8Array | string) => {
    if (closed || !streamRef) return;
    if (!streamRef.push(chunk)) {
      req.pause();
    }
  };

  const onEnd = () => {
    if (closed || !streamRef) return;
    closed = true;
    detachListeners();
    streamRef.push(null);
  };

  const onError = (error: Error) => {
    if (closed || !streamRef) return;
    closed = true;
    detachListeners();
    streamRef.destroy(error);
  };

  const onAborted = () => {
    if (closed || !streamRef) return;
    closed = true;
    detachListeners();
    streamRef.destroy(new Error("Request aborted"));
  };

  const onClose = () => {
    if (closed || !streamRef) return;
    closed = true;
    detachListeners();
    if (req.complete || req.readableEnded) streamRef.push(null);
    else streamRef.destroy(new Error("Request closed prematurely"));
  };

  const stream = new Readable({
    highWaterMark: REQUEST_STREAM_HIGH_WATER_MARK,
    read() {
      if (!closed && !req.destroyed) {
        req.resume();
      }
    },
    destroy(error, callback) {
      cleanup();
      callback(error);
    },
  });
  streamRef = stream;

  req.on("data", onData);
  req.once("end", onEnd);
  req.once("error", onError);
  req.once("aborted", onAborted);
  req.once("close", onClose);

  return { body: stream, cleanup };
}

export async function proxyToAPI(event: H3Event, customPath?: string) {
  const config = useRuntimeConfig();
  const dispatcher = getProxyDispatcher(
    Number(config.apiProxy?.headersTimeout) || 650000,
    Number(config.apiProxy?.bodyTimeout) || 650000,
  );
  const rawPath = customPath || event.path.replace(/^\/api/, "");
  const targetUrl = buildApiProxyTarget(config.public.apiUrl, rawPath);
  const parsedTarget = new URL(targetUrl);

  const forwardedHeaders = buildForwardedHeaders(event.node.req);
  const clientContext = forwardedHeaders["x-enfyra-client-context"];
  const headers: Record<string, string> = {
    ...(event.context.proxyHeaders || {}),
    ...forwardedHeaders,
  };
  if (!clientContext) delete headers["x-enfyra-client-context"];
  const accept = getRequestHeader(event, "accept");
  if (accept) headers.accept = accept || "";
  const uploadId = getRequestHeader(event, "x-enfyra-upload-id");
  if (uploadId) headers["x-enfyra-upload-id"] = uploadId;

  const delivery = beginProxyDelivery(event, "eapp");
  headers[deliveryHopHeader] = delivery.snapshot.hopId;
  const controller = new AbortController();
  const abort = () => {
    if (!event.node.res.writableEnded) controller.abort();
  };
  const onAborted = () => {
    delivery.failure("downstream", "response", "request_aborted");
    abort();
  };
  const onClose = () => {
    delivery.mark("response_close");
    if (!event.node.res.writableEnded) delivery.failure("downstream", "response", "response_close");
    abort();
    delivery.report();
  };
  const onError = (error: Error) => delivery.failure("downstream", "response", "response_error", error);
  const onFinish = () => delivery.mark("response_finish");
  event.node.req.once("aborted", onAborted);
  event.node.res.once("close", onClose);
  event.node.res.once("error", onError);
  event.node.res.once("finish", onFinish);
  if (event.node.req.aborted || event.node.res.destroyed) onAborted();

  const upstreamHeaders = buildUpstreamHeaders(event, targetUrl, headers, clientContext);
  const requestBody = await createSafeRequestBody(event);

  try {
    const response = (await dispatcher.request({
      origin: parsedTarget.origin,
      path: `${parsedTarget.pathname}${parsedTarget.search}`,
      method: event.method,
      headers: upstreamHeaders,
      ...(requestBody.body !== undefined ? { body: requestBody.body } : {}),
      signal: controller.signal,
    })) as Dispatcher.ResponseData;

    event.node.res.statusCode = response.statusCode;
    for (const [key, value] of Object.entries(response.headers)) {
      if (value === undefined || value === null) continue;
      const lower = key.toLowerCase();
      if (
        HOP_BY_HOP_HEADERS.has(lower) ||
        CORS_RESPONSE_HEADERS_SET.has(lower) ||
        lower === deliveryHopHeader
      ) {
        continue;
      }
      event.node.res.setHeader(key, value);
    }
    applyBridgeCorsDecision(event);
    delivery.snapshot.upstreamStatusCode = response.statusCode;
    delivery.mark("upstream_headers");

    if (
      event.method === "HEAD" ||
      response.statusCode === 204 ||
      response.statusCode === 304
    ) {
      await response.body.dump().catch(() => {});
      event.node.res.end();
      return;
    }

    const source = response.body;
    source.on("data", (chunk: Buffer) => delivery.chunk(chunk.byteLength));
    source.once("error", (error: Error) => delivery.failure("upstream", "body", "source_error", error));
    source.once("end", () => delivery.mark("source_end"));
    try {
      await pipeline(source, event.node.res, { signal: controller.signal });
      delivery.mark("relay_end");
    } catch (error) {
      delivery.failure("bridge", "body", "relay_error", error);
      throw error;
    }
  } catch (error) {
    const beforeHeaders = delivery.snapshot.upstreamStatusCode === undefined;
    if (beforeHeaders && !controller.signal.aborted && !event.node.res.destroyed) {
      invalidateBackendReadiness();
    }
    delivery.failure("upstream", beforeHeaders ? "headers" : "body", "proxy_error", error);
    if (controller.signal.aborted || event.node.res.destroyed) return;
    if (beforeHeaders) {
      throw createError({
        statusCode: 502,
        statusMessage: "Bad Gateway",
        cause: error,
      });
    }
    throw error;
  } finally {
    requestBody.cleanup();
    delivery.report();
    event.node.req.off("aborted", onAborted);
    event.node.res.off("close", onClose);
    event.node.res.off("error", onError);
    event.node.res.off("finish", onFinish);
  }
}
