import { createHmac } from 'node:crypto';
import type { IncomingMessage } from 'node:http';
import type { ForwardedClientContext } from '../../../types/enfyra/client-context';

const CLIENT_CONTEXT_HMAC_DOMAIN = 'enfyra-client-context:v1:';
const CONTEXT_HEADERS = [
  'x-forwarded-for', 'forwarded', 'x-real-ip', 'cf-connecting-ip', 'cf-connecting-ipv6',
  'host', 'x-forwarded-host', 'x-forwarded-proto', 'x-forwarded-port',
  'origin', 'referer', 'user-agent',
];
const IP_CONTEXT_HEADERS = new Set([
  'x-forwarded-for', 'forwarded', 'x-real-ip', 'cf-connecting-ip', 'cf-connecting-ipv6',
]);
const MAX_CONTEXT_BYTES = 6144;

export function encodeClientContext(req: IncomingMessage, secret?: string): string | undefined {
  const signingSecret = (secret ?? process.env.ENFYRA_CLIENT_CONTEXT_SECRET)?.trim();
  if (!signingSecret) return undefined;

  const context: ForwardedClientContext = {
    version: 1,
    peerIp: req?.socket?.remoteAddress ?? 'unknown',
    headers: {},
  };
  const present: Array<[string, string | string[]]> = [];
  for (const name of CONTEXT_HEADERS) {
    const value = req?.headers?.[name];
    if (typeof value !== 'string' && !(Array.isArray(value) && value.every(item => typeof item === 'string'))) continue;
    context.headers[name] = value;
    present.push([name, value]);
  }
  let serialized = Buffer.from(JSON.stringify(context), 'utf8');
  if (serialized.byteLength > MAX_CONTEXT_BYTES) {
    context.headers = {};
    for (const [name, value] of present) {
      context.headers[name] = value;
      if (Buffer.byteLength(JSON.stringify(context)) > MAX_CONTEXT_BYTES) {
        delete context.headers[name];
        if (IP_CONTEXT_HEADERS.has(name)) context.headers[name] = 'unknown';
      }
    }
    serialized = Buffer.from(JSON.stringify(context), 'utf8');
  }
  const payload = serialized.toString('base64url');
  const signature = createHmac('sha256', signingSecret)
    .update(CLIENT_CONTEXT_HMAC_DOMAIN)
    .update(payload)
    .digest('base64url');
  return `${payload}.${signature}`;
}
