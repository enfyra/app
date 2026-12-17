import { createHmac } from 'node:crypto';
import type { IncomingMessage } from 'node:http';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { encodeClientContext } from '../../app/utils/enfyra/server/clientContext';
import { buildForwardedHeaders } from '../../app/utils/enfyra/server/forwardedHeaders';

const TEST_SECRET = 'test-client-context-secret-0123456789';
const HMAC_DOMAIN = 'enfyra-client-context:v1:';
const build = (headers: Record<string, unknown>, peer = '198.51.100.20') => buildForwardedHeaders({ headers, socket: { remoteAddress: peer } } as unknown as IncomingMessage);

function decodeSignedContext(headerValue: string | undefined, secret = TEST_SECRET) {
  expect(headerValue).toBeTypeOf('string');
  const [payload, signature, extra] = String(headerValue).split('.');
  expect(extra).toBeUndefined();
  expect(signature).toHaveLength(43);
  const expected = createHmac('sha256', secret).update(HMAC_DOMAIN).update(payload!).digest('base64url');
  expect(signature).toBe(expected);
  return JSON.parse(Buffer.from(payload!, 'base64url').toString());
}

describe('Backend forwarding provenance', () => {
  const previousSecret = process.env.ENFYRA_CLIENT_CONTEXT_SECRET;

  beforeEach(() => {
    process.env.ENFYRA_CLIENT_CONTEXT_SECRET = TEST_SECRET;
  });

  afterEach(() => {
    if (previousSecret === undefined) delete process.env.ENFYRA_CLIENT_CONTEXT_SECRET;
    else process.env.ENFYRA_CLIENT_CONTEXT_SECRET = previousSecret;
  });

  it('replaces caller-supplied bridge context with a freshly signed snapshot', () => {
    const headers = build({
      'x-enfyra-client-context': 'forged',
      'cf-connecting-ip': '198.51.100.20',
      'x-forwarded-for': '198.51.100.20',
      'user-agent': 'fixture-agent',
      authorization: 'Bearer do-not-copy',
      cookie: 'do-not-copy',
      origin: 'https://example.com',
    }, '173.245.48.1');
    const context = decodeSignedContext(headers['x-enfyra-client-context']);
    expect(context).toEqual({ version: 1, peerIp: '173.245.48.1', headers: {
      'cf-connecting-ip': '198.51.100.20', 'x-forwarded-for': '198.51.100.20',
      'user-agent': 'fixture-agent', origin: 'https://example.com',
    } });
  });

  it('omits client context when ENFYRA_CLIENT_CONTEXT_SECRET is unset or blank while keeping forwarding headers', () => {
    for (const secret of [undefined, '', '   ']) {
      if (secret === undefined) delete process.env.ENFYRA_CLIENT_CONTEXT_SECRET;
      else process.env.ENFYRA_CLIENT_CONTEXT_SECRET = secret;
      const headers = build({
        'x-enfyra-client-context': 'forged.signature',
        'x-forwarded-for': '198.51.100.20',
        'cf-connecting-ip': '198.51.100.20',
      }, '173.245.48.1');
      expect(headers['x-enfyra-client-context']).toBeUndefined();
      expect(headers['x-forwarded-for']).toBe('198.51.100.20, 173.245.48.1');
      expect(headers['cf-connecting-ip']).toBe('198.51.100.20');
    }
  });

  it('supports signing with an explicit secret parameter', () => {
    delete process.env.ENFYRA_CLIENT_CONTEXT_SECRET;
    const wire = encodeClientContext({ headers: { origin: 'https://app.example.test' }, socket: { remoteAddress: '198.51.100.20' } } as unknown as IncomingMessage, 'explicit-secret-0123456789');
    expect(decodeSignedContext(wire, 'explicit-secret-0123456789')).toEqual({
      version: 1,
      peerIp: '198.51.100.20',
      headers: { origin: 'https://app.example.test' },
    });
  });

  it('bounds the metadata envelope without forwarding secrets or invalid header values', () => {
    const headers = build({ 'user-agent': 'a'.repeat(20000), 'cf-connecting-ip': ['1.1.1.1', '2.2.2.2'] });
    expect(headers['x-enfyra-client-context']!.length).toBeLessThanOrEqual(12288);
    const context = decodeSignedContext(headers['x-enfyra-client-context']);
    expect(context.peerIp).toBe('198.51.100.20');
    expect(context.headers['user-agent']).toBeUndefined();
    expect(context.headers['cf-connecting-ip']).toEqual(['1.1.1.1', '2.2.2.2']);
  });
  it('always appends the observed peer after an untrusted supplied chain', () => {
    expect(build({ 'x-forwarded-for': '1.1.1.1' })['x-forwarded-for']).toBe('1.1.1.1, 198.51.100.20');
  });
  it('preserves the Cloudflare hop and identity for ESV trust evaluation', () => {
    const headers = build({ 'x-forwarded-for': '198.51.100.20', 'cf-connecting-ip': '198.51.100.20' }, '173.245.48.1');
    expect(headers).toEqual({ 'x-forwarded-for': '198.51.100.20, 173.245.48.1', 'cf-connecting-ip': '198.51.100.20', 'x-enfyra-client-context': expect.stringMatching(/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]{43}$/) });
    expect(decodeSignedContext(headers['x-enfyra-client-context']).peerIp).toBe('173.245.48.1');
  });
  it('preserves IPv6 endpoints in RFC7239 chains', () => {
    expect(build({ forwarded: 'for="[2001:db8::1]:443";proto=https' }, '10.0.0.2')['x-forwarded-for']).toBe('[2001:db8::1]:443, 10.0.0.2');
  });
  it('does not substitute an alternate header after malformed XFF', () => {
    expect(build({ 'x-forwarded-for': ['1.1.1.1'], 'x-real-ip': '2.2.2.2' })['x-forwarded-for']).toBe('unknown, 198.51.100.20');
  });
  it('records the actual peer without existing proxy headers', () => {
    expect(build({})['x-forwarded-for']).toBe('198.51.100.20');
  });
});
