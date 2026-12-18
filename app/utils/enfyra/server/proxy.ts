import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import type { ReadableStream as NodeReadableStream } from "node:stream/web";
import { type H3Event, getProxyRequestHeaders, getRequestHeader, readRawBody, sendProxy } from "h3";
import { Agent, fetch as undiciFetch } from "undici";
import { buildForwardedHeaders } from "./forwardedHeaders";
import { isSameAppOrigin } from "./requestOrigin";
import { beginProxyDelivery, deliveryHopHeader } from "./proxyDelivery";
import { invalidateBackendReadiness } from "../../../../server/utils/backend-readiness";

const PAYLOAD_METHODS = new Set(["PATCH", "POST", "PUT", "DELETE"]);
const REQUEST_STREAM_HIGH_WATER_MARK = 256 * 1024;
const textEncoder = new TextEncoder();

const CORS_RESPONSE_HEADERS = [
  "access-control-allow-origin",
  "access-control-allow-credentials",
  "access-control-allow-methods",
  "access-control-allow-headers",
  "access-control-expose-headers",
  "access-control-max-age",
];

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

function toUint8Array(chunk: Buffer | Uint8Array | string): Uint8Array {
  if (typeof chunk === "string") return textEncoder.encode(chunk);
  return chunk instanceof Uint8Array ? chunk : new Uint8Array(chunk);
}

function buildUpstreamHeaders(
  event: H3Event,
  targetUrl: string,
  extraHeaders: Record<string, string>,
  clientContext: string | undefined,
): Headers {
  const headers = new Headers();
  const inboundHeaders = getProxyRequestHeaders(event, { host: targetUrl.startsWith("/") });
  for (const [key, value] of Object.entries(inboundHeaders)) {
    if (value !== undefined) {
      headers.set(key, Array.isArray(value) ? value.join(", ") : String(value));
    }
  }
  for (const [key, value] of Object.entries(extraHeaders)) {
    if (value !== undefined) {
      headers.set(key, value);
    }
  }
  if (isSameAppOrigin(event.node.req)) headers.delete("origin");
  if (clientContext) headers.set("x-enfyra-client-context", clientContext);
  else headers.delete("x-enfyra-client-context");
  return headers;
}

function createSafeRequestWebStream(event: H3Event): {
  body: ReadableStream<Uint8Array> | undefined;
  cleanup: () => void;
} {
  if (!PAYLOAD_METHODS.has(event.method)) {
    return { body: undefined, cleanup: () => {} };
  }

  const prebuiltStream =
    event.web?.request?.body ||
    (event as H3Event & { _requestBody?: ReadableStream<Uint8Array> })._requestBody;
  if (prebuiltStream) {
    return { body: prebuiltStream as ReadableStream<Uint8Array>, cleanup: () => {} };
  }

  const req = event.node.req;
  if ("rawBody" in req || "body" in req || "__unenv__" in req) {
    let closed = false;
    const body = new ReadableStream<Uint8Array>({
      async start(controller) {
        try {
          const rawBody = await readRawBody(event, false);
          if (closed) return;
          if (rawBody) {
            const bytes = toUint8Array(rawBody);
            if (bytes.byteLength > 0) controller.enqueue(bytes);
          }
          closed = true;
          controller.close();
        } catch (error) {
          if (closed) return;
          closed = true;
          try {
            controller.error(error);
          } catch {}
        }
      },
      cancel() {
        closed = true;
      },
    });
    return {
      body,
      cleanup: () => {
        closed = true;
      },
    };
  }

  let closed = false;
  let onData: ((chunk: Buffer | Uint8Array | string) => void) | undefined;
  let onEnd: (() => void) | undefined;
  let onError: ((error: Error) => void) | undefined;
  let onAborted: (() => void) | undefined;
  let onClose: (() => void) | undefined;

  const detachListeners = () => {
    if (onData) req.off("data", onData);
    if (onEnd) req.off("end", onEnd);
    if (onError) req.off("error", onError);
    if (onAborted) req.off("aborted", onAborted);
    if (onClose) req.off("close", onClose);
  };

  const cleanup = () => {
    if (closed) return;
    closed = true;
    detachListeners();
    if (!req.readableEnded && !req.destroyed) {
      req.pause();
    }
  };

  const body = new ReadableStream<Uint8Array>(
    {
      start(controller) {
        if (req.readableEnded) {
          closed = true;
          controller.close();
          return;
        }

        onData = (chunk: Buffer | Uint8Array | string) => {
          if (closed) return;
          try {
            controller.enqueue(toUint8Array(chunk));
          } catch {
            cleanup();
            return;
          }
          if (controller.desiredSize !== null && controller.desiredSize <= 0) {
            req.pause();
          }
        };

        onEnd = () => {
          if (closed) return;
          closed = true;
          detachListeners();
          try {
            controller.close();
          } catch {}
        };

        onError = (error: Error) => {
          if (closed) return;
          closed = true;
          detachListeners();
          try {
            controller.error(error);
          } catch {}
        };

        onAborted = () => {
          if (closed) return;
          closed = true;
          detachListeners();
          try {
            controller.error(new Error("Request aborted"));
          } catch {}
        };

        onClose = () => {
          if (closed) return;
          closed = true;
          detachListeners();
          try {
            if (req.complete || req.readableEnded) controller.close();
            else controller.error(new Error("Request closed prematurely"));
          } catch {}
        };

        req.on("data", onData);
        req.once("end", onEnd);
        req.once("error", onError);
        req.once("aborted", onAborted);
        req.once("close", onClose);
      },
      pull() {
        if (!closed && !req.destroyed) {
          req.resume();
        }
      },
      cancel() {
        cleanup();
      },
    },
    new ByteLengthQueuingStrategy({ highWaterMark: REQUEST_STREAM_HIGH_WATER_MARK }),
  );

  return { body, cleanup };
}

export async function proxyToAPI(event: H3Event, customPath?: string) {
  const config = useRuntimeConfig();
  const dispatcher = getProxyDispatcher(
    Number(config.apiProxy?.headersTimeout) || 650000,
    Number(config.apiProxy?.bodyTimeout) || 650000,
  );
  const rawPath = customPath || event.path.replace(/^\/api/, "");
  const targetUrl = buildApiProxyTarget(config.public.apiUrl, rawPath);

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

  const delivery = beginProxyDelivery(event, 'eapp');
  headers[deliveryHopHeader] = delivery.snapshot.hopId;
  const controller = new AbortController();
  const abort = () => {
    if (!event.node.res.writableEnded) controller.abort();
  };
  const onAborted = () => {
    delivery.failure('downstream', 'response', 'request_aborted');
    abort();
  };
  const onClose = () => {
    delivery.mark('response_close');
    if (!event.node.res.writableEnded) delivery.failure('downstream', 'response', 'response_close');
    abort();
    delivery.report();
  };
  const onError = (error: Error) => delivery.failure('downstream', 'response', 'response_error', error);
  const onFinish = () => delivery.mark('response_finish');
  event.node.req.once("aborted", onAborted);
  event.node.res.once("close", onClose);
  event.node.res.once('error', onError);
  event.node.res.once('finish', onFinish);
  if (event.node.req.aborted || event.node.res.destroyed) onAborted();

  const upstreamHeaders = buildUpstreamHeaders(event, targetUrl, headers, clientContext);
  const requestStream = createSafeRequestWebStream(event);

  try {
    return await sendProxy(event, targetUrl, {
      fetch: (input, init) => {
        const finalHeaders = new Headers(init?.headers);
        if (isSameAppOrigin(event.node.req)) finalHeaders.delete('origin');
        if (clientContext) finalHeaders.set('x-enfyra-client-context', clientContext);
        else finalHeaders.delete('x-enfyra-client-context');
        return undiciFetch(String(input), {
          ...init,
          headers: finalHeaders,
          dispatcher,
        } as Parameters<typeof undiciFetch>[1]) as unknown as Promise<Response>;
      },
      fetchOptions: {
        method: event.method,
        headers: upstreamHeaders,
        redirect: "manual",
        signal: controller.signal,
        ...(requestStream.body ? { body: requestStream.body, duplex: "half" as const } : {}),
      },
      onResponse: async (_event, response) => {
        event.node.res.removeHeader(deliveryHopHeader);
        applyBridgeCorsDecision(event);
        delivery.snapshot.upstreamStatusCode = response.status;
        delivery.mark('upstream_headers');
        if (response.body) {
          const source = Readable.fromWeb(response.body as NodeReadableStream<Uint8Array>);
          source.on('data', (chunk: Buffer) => delivery.chunk(chunk.byteLength));
          source.once('error', error => delivery.failure('upstream', 'body', 'source_error', error));
          source.once('end', () => delivery.mark('source_end'));
          try {
            await pipeline(source, event.node.res, { signal: controller.signal });
            delivery.mark('relay_end');
          } catch (error) {
            delivery.failure('bridge', 'body', 'relay_error', error);
            throw error;
          }
        } else {
          event.node.res.end();
        }
      },
    });
  } catch (error) {
    if (delivery.snapshot.upstreamStatusCode === undefined && !controller.signal.aborted && !event.node.res.destroyed) {
      invalidateBackendReadiness();
    }
    delivery.failure('upstream', delivery.snapshot.upstreamStatusCode === undefined ? 'headers' : 'body', 'proxy_error', error);
    if (controller.signal.aborted || event.node.res.destroyed) return;
    throw error;
  } finally {
    requestStream.cleanup();
    delivery.report();
    event.node.req.off("aborted", onAborted);
    event.node.res.off("close", onClose);
    event.node.res.off('error', onError);
    event.node.res.off('finish', onFinish);
  }
}
