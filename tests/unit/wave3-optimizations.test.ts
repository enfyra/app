import { createHmac } from 'node:crypto';
import type { IncomingMessage } from 'node:http';
import { createEvent } from 'h3';
import { describe, expect, it, vi } from 'vitest';
import { encodeClientContext } from '../../app/utils/enfyra/server/clientContext';
import { createBackendReadinessGate } from '../../server/utils/backend-readiness-gate';
import { getAppRequestOrigin, isSameAppOrigin } from '../../app/utils/enfyra/server/requestOrigin';
import {
  isAccessTokenExpired,
  shouldRefreshAccessToken,
  validateTokens,
} from '../../app/utils/enfyra/server/refreshToken';

function makeReq(headers: Record<string, unknown>, peer = '127.0.0.1', encrypted = false) {
  return { headers, socket: { remoteAddress: peer, encrypted } } as unknown as IncomingMessage;
}

describe('Wave 3 eApp Nitro optimizations', () => {
  it('D3: encodeClientContext produces valid signed payload on fast-path and truncates oversized headers cleanly', () => {
    const secret = 'wave3-secret-0123456789abcdef';
    const smallReq = makeReq({
      'x-forwarded-for': '203.0.113.10',
      host: 'admin.example.test',
      'x-forwarded-proto': 'https',
    });
    const small = encodeClientContext(smallReq, secret);
    expect(small).toBeDefined();
    const [sPayload, sSig] = small!.split('.');
    expect(sSig).toBe(
      createHmac('sha256', secret)
        .update('enfyra-client-context:v1:')
        .update(sPayload!)
        .digest('base64url'),
    );
    expect(JSON.parse(Buffer.from(sPayload!, 'base64url').toString())).toEqual({
      version: 1,
      peerIp: '127.0.0.1',
      headers: {
        'x-forwarded-for': '203.0.113.10',
        host: 'admin.example.test',
        'x-forwarded-proto': 'https',
      },
    });

    const bigReq = makeReq({
      'x-forwarded-for': 'a'.repeat(7000),
      host: 'admin.example.test',
      'user-agent': 'b'.repeat(7000),
    });
    const big = encodeClientContext(bigReq, secret);
    const [bPayload] = big!.split('.');
    const decoded = JSON.parse(Buffer.from(bPayload!, 'base64url').toString());
    expect(decoded.headers['x-forwarded-for']).toBe('unknown');
    expect(decoded.headers.host).toBe('admin.example.test');
    expect(decoded.headers['user-agent']).toBeUndefined();
    expect(Buffer.byteLength(JSON.stringify(decoded))).toBeLessThanOrEqual(6144);
  });

  it('D4: BackendReadinessGate exposes synchronous isReady() reflecting TTL and invalidation', async () => {
    const probe = vi.fn(async () => true);
    const gate = createBackendReadinessGate(probe, { readyTtlMs: 30_000, timeoutMs: 100 });
    expect(gate.isReady()).toBe(false);
    await gate.wait();
    expect(gate.isReady()).toBe(true);
    expect(probe).toHaveBeenCalledOnce();
    gate.invalidate();
    expect(gate.isReady()).toBe(false);
  });

  it('D7: isSameAppOrigin handles default ports, uppercase hosts, and invalidates when headers mutate', () => {
    expect(getAppRequestOrigin(makeReq({ host: 'example.test:80' }))).toBe('http://example.test');
    expect(getAppRequestOrigin(makeReq({ host: 'example.test:443' }, '127.0.0.1', true))).toBe('https://example.test');
    expect(getAppRequestOrigin(makeReq({ host: 'EXAMPLE.TEST:8443' }, '127.0.0.1', true))).toBe('https://example.test:8443');
    expect(getAppRequestOrigin(makeReq({ host: '[::1]:3000' }, '::1'))).toBe('http://[::1]:3000');

    const headers: Record<string, unknown> = {
      host: 'admin.example.test',
      origin: 'https://admin.example.test',
      'x-forwarded-proto': 'https',
    };
    const req = makeReq(headers);
    expect(isSameAppOrigin(req)).toBe(true);
    expect(isSameAppOrigin(req)).toBe(true);
    headers.origin = 'https://evil.test';
    expect(isSameAppOrigin(req)).toBe(false);
  });

  it('D8: validateTokens short-circuits without Cookie header and reuses single parse + JWT exp cache', () => {
    const emptyEvent = createEvent({ headers: {} } as never, {} as never);
    expect(validateTokens(emptyEvent)).toEqual({
      accessToken: null,
      refreshToken: null,
      needsRefresh: false,
    });

    const futureExp = Math.floor(Date.now() / 1000) + 3600;
    const validJwt = `hdr.${Buffer.from(JSON.stringify({ exp: futureExp })).toString('base64url')}.sig`;
    const event = createEvent(
      { headers: { cookie: `accessToken=${validJwt}; refreshToken=rt-xyz` } } as never,
      {} as never,
    );
    expect(validateTokens(event)).toEqual({
      accessToken: validJwt,
      refreshToken: 'rt-xyz',
      needsRefresh: false,
    });
    expect(isAccessTokenExpired(validJwt)).toBe(false);
    expect(shouldRefreshAccessToken(validJwt)).toBe(false);

    const soonExp = Math.floor(Date.now() / 1000) + 10;
    const soonJwt = `hdr.${Buffer.from(JSON.stringify({ exp: soonExp })).toString('base64url')}.sig`;
    expect(isAccessTokenExpired(soonJwt)).toBe(false);
    expect(shouldRefreshAccessToken(soonJwt)).toBe(true);
  });
});
