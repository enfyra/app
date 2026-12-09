import { createServer, type Server } from 'node:http';
import { createApp, toNodeListener } from 'h3';
import { afterEach, describe, expect, it, vi } from 'vitest';
import assetsHandler from '../../server/routes/assets/[...]';
import packagesHandler, {
  clearPackageBundleCache,
  getPackageBundleCacheStats,
  isValidPackageName,
  isValidPackageVersion,
} from '../../server/api/packages.get';
import npmSearchHandler, { clearNpmSearchCache } from '../../server/api/npm-search.get';
import { clearCorsCache, getValidatedOrigins } from '../../server/middleware/cors';
import { createBackendReadinessGate } from '../../server/utils/backend-readiness-gate';

const config = { public: { apiUrl: '' } };
vi.stubGlobal('useRuntimeConfig', () => config);
const servers: Server[] = [];
const originalFetch = globalThis.fetch;

async function listen(server: Server) {
  servers.push(server);
  await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  if (!address || typeof address === 'string') throw new Error('Missing test port');
  return `http://127.0.0.1:${address.port}`;
}

afterEach(async () => {
  globalThis.fetch = originalFetch;
  clearPackageBundleCache();
  clearNpmSearchCache();
  await clearCorsCache();
  await Promise.all(servers.splice(0).map(server => new Promise<void>(resolve => {
    server.closeAllConnections();
    server.close(() => resolve());
  })));
});

describe('eApp bridge security and caching hardening', () => {
  it('preserves wildcard CORS without credentials on proxied /assets/* responses', async () => {
    config.public.apiUrl = await listen(createServer((_req, res) => {
      res.setHeader('access-control-allow-origin', 'https://upstream.invalid');
      res.setHeader('access-control-allow-credentials', 'true');
      res.setHeader('content-type', 'text/plain');
      res.end('asset-bytes');
    }));
    const url = await listen(createServer(toNodeListener(createApp().use(assetsHandler))));
    const response = await originalFetch(`${url}/assets/sample.txt`, {
      headers: { origin: 'https://consumer.invalid' },
    });
    expect(response.status).toBe(200);
    expect(response.headers.get('access-control-allow-origin')).toBe('*');
    expect(response.headers.get('access-control-allow-credentials')).toBeNull();
    expect(await response.text()).toBe('asset-bytes');
  });

  it('rejects unauthenticated and forged-token requests to /api/packages and /api/npm-search', async () => {
    config.public.apiUrl = await listen(createServer((req, res) => {
      if (req.url?.startsWith('/me') && req.headers.authorization === 'Bearer valid-token') {
        res.setHeader('content-type', 'application/json');
        res.end(JSON.stringify({ data: [{ id: 1 }] }));
        return;
      }
      res.writeHead(401, { 'content-type': 'application/json' });
      res.end(JSON.stringify({ error: { message: 'Unauthorized' } }));
    }));

    const pkgUrl = await listen(createServer(toNodeListener(createApp().use(packagesHandler))));
    const npmUrl = await listen(createServer(toNodeListener(createApp().use(npmSearchHandler))));

    const unauthPkg = await originalFetch(`${pkgUrl}/?name=dayjs`);
    expect(unauthPkg.status).toBe(401);

    const forgedPkg = await originalFetch(`${pkgUrl}/?name=dayjs`, {
      headers: { authorization: 'Bearer forged-token' },
    });
    expect(forgedPkg.status).toBe(401);

    const unauthNpm = await originalFetch(`${npmUrl}/?q=dayjs`);
    expect(unauthNpm.status).toBe(401);

    const forgedNpm = await originalFetch(`${npmUrl}/?q=dayjs`, {
      headers: { authorization: 'Bearer forged-token' },
    });
    expect(forgedNpm.status).toBe(401);
  });

  it('validates /api/packages inputs and deduplicates concurrent CDN fetches', async () => {
    expect(isValidPackageName('dayjs')).toBe(true);
    expect(isValidPackageName('@vueuse/core')).toBe(true);
    expect(isValidPackageName('chart.js/auto')).toBe(true);
    expect(isValidPackageName('../etc/passwd')).toBe(false);
    expect(isValidPackageName('dayjs?foo=bar')).toBe(false);
    expect(isValidPackageVersion('1.11.13')).toBe(true);
    expect(isValidPackageVersion('1.0.0/../../bad')).toBe(false);

    config.public.apiUrl = await listen(createServer((req, res) => {
      if (req.url?.startsWith('/me') && req.headers.authorization === 'Bearer valid-token') {
        res.setHeader('content-type', 'application/json');
        res.end(JSON.stringify({ data: [{ id: 1 }] }));
        return;
      }
      res.writeHead(401).end();
    }));

    let cdnCalls = 0;
    let releaseCdn!: () => void;
    const cdnGate = new Promise<void>(resolve => { releaseCdn = resolve; });
    globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
      const target = String(input);
      if (target.startsWith('https://esm.sh/')) {
        cdnCalls++;
        await cdnGate;
        const body = 'export const answer = 42;\n' + ' '.repeat(1100);
        return new Response(body, { status: 200, headers: { 'content-type': 'application/javascript' } });
      }
      return originalFetch(input, init);
    }) as typeof fetch;

    const pkgUrl = await listen(createServer(toNodeListener(createApp().use(packagesHandler))));
    const authHeaders = { authorization: 'Bearer valid-token' };

    const badName = await originalFetch(`${pkgUrl}/?name=../secret`, { headers: authHeaders });
    expect(badName.status).toBe(400);

    const badExternals = await originalFetch(`${pkgUrl}/?name=dayjs&externals=${encodeURIComponent('{"not":"array"}')}`, { headers: authHeaders });
    expect(badExternals.status).toBe(400);

    const concurrent = Promise.all([
      originalFetch(`${pkgUrl}/?name=dayjs&version=1.11.13`, { headers: authHeaders }),
      originalFetch(`${pkgUrl}/?name=dayjs&version=1.11.13`, { headers: authHeaders }),
      originalFetch(`${pkgUrl}/?name=dayjs&version=1.11.13`, { headers: authHeaders }),
    ]);
    await vi.waitFor(() => expect(cdnCalls).toBe(1));
    releaseCdn();

    const responses = await concurrent;
    expect(cdnCalls).toBe(1);
    for (const res of responses) {
      expect(res.status).toBe(200);
      expect(await res.text()).toContain('export const answer = 42;');
    }

    const hit = await originalFetch(`${pkgUrl}/?name=dayjs&version=1.11.13`, { headers: authHeaders });
    expect(hit.status).toBe(200);
    expect(hit.headers.get('x-cache')).toBe('HIT');
    expect(cdnCalls).toBe(1);
    expect(getPackageBundleCacheStats().entries).toBe(1);
  });

  it('deduplicates concurrent CORS origin fetches on cold cache', async () => {
    let originRequests = 0;
    let releaseOrigins!: () => void;
    const gate = new Promise<void>(resolve => { releaseOrigins = resolve; });

    config.public.apiUrl = await listen(createServer(async (req, res) => {
      if (req.url?.startsWith('/enfyra_cors_origin')) {
        originRequests++;
        await gate;
        res.setHeader('content-type', 'application/json');
        res.end(JSON.stringify({ data: [{ value: 'https://allowed.invalid', isEnabled: true }] }));
        return;
      }
      res.writeHead(404).end();
    }));

    const pending = Promise.all(Array.from({ length: 10 }, () => getValidatedOrigins()));
    await vi.waitFor(() => expect(originRequests).toBe(1));
    releaseOrigins();

    const results = await pending;
    expect(originRequests).toBe(1);
    for (const result of results) {
      expect(result.loaded).toBe(true);
      expect(result.origins).toEqual(['https://allowed.invalid']);
    }
  });

  it('invalidates backend readiness cache immediately on explicit invalidate()', async () => {
    let probes = 0;
    const gate = createBackendReadinessGate(async () => {
      probes++;
      return true;
    }, { readyTtlMs: 5_000, timeoutMs: 200, intervalMs: 1 });

    await gate.wait();
    await gate.wait();
    expect(probes).toBe(1);

    gate.invalidate();
    await gate.wait();
    expect(probes).toBe(2);
  });
});
