import { createError, defineEventHandler, getQuery, setHeader } from "h3";
import { requireBridgeAuth } from "../utils/bridge-auth";

interface CachedPackageBundle {
  code: string;
  bytes: number;
  timestamp: number;
}

const CACHE_TTL_MS = 24 * 60 * 60 * 1000;
const CACHE_MAX_ENTRIES = 64;
const CACHE_MAX_BYTES = 32 * 1024 * 1024;
const CDN_FETCH_TIMEOUT_MS = 15_000;
const MAX_EXTERNALS = 50;
const MAX_PACKAGE_SPEC_LENGTH = 214;
const MAX_BUNDLE_BYTES = 8 * 1024 * 1024;

const PACKAGE_NAME_PATTERN =
  /^(?:@[a-z0-9][a-z0-9._-]{0,100}\/)?[a-z0-9][a-z0-9._-]{0,100}(?:\/[A-Za-z0-9._-]+)*$/;
const PACKAGE_VERSION_PATTERN = /^[0-9A-Za-z][0-9A-Za-z._+-]{0,63}$/;

const cache = new Map<string, CachedPackageBundle>();
const inFlightBundles = new Map<string, Promise<string>>();
let cacheTotalBytes = 0;

const CDN_BASE = "https://esm.sh";

export function isValidPackageName(value: unknown): value is string {
  if (typeof value !== "string") return false;
  if (value.length === 0 || value.length > MAX_PACKAGE_SPEC_LENGTH) return false;
  if (value.includes("..")) return false;
  return PACKAGE_NAME_PATTERN.test(value);
}

export function isValidPackageVersion(value: unknown): value is string {
  if (typeof value !== "string") return false;
  if (value.length === 0 || value.includes("..")) return false;
  return PACKAGE_VERSION_PATTERN.test(value);
}

function parseExternalsQuery(raw: unknown): string[] {
  if (raw === undefined || raw === null || raw === "") return [];
  if (typeof raw !== "string") {
    throw createError({ statusCode: 400, statusMessage: "Invalid externals parameter" });
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw createError({ statusCode: 400, statusMessage: "Invalid externals JSON" });
  }
  if (!Array.isArray(parsed) || parsed.length > MAX_EXTERNALS) {
    throw createError({ statusCode: 400, statusMessage: "Invalid externals list" });
  }
  const unique = new Set<string>();
  for (const item of parsed) {
    if (!isValidPackageName(item)) {
      throw createError({ statusCode: 400, statusMessage: "Invalid external package name" });
    }
    unique.add(item);
  }
  return [...unique].sort();
}

function deleteCacheEntry(key: string): void {
  const existing = cache.get(key);
  if (!existing) return;
  cache.delete(key);
  cacheTotalBytes = Math.max(0, cacheTotalBytes - existing.bytes);
}

function getCachedBundle(key: string, now: number): string | null {
  const entry = cache.get(key);
  if (!entry) return null;
  if (now - entry.timestamp >= CACHE_TTL_MS) {
    deleteCacheEntry(key);
    return null;
  }
  cache.delete(key);
  cache.set(key, entry);
  return entry.code;
}

function setCachedBundle(key: string, code: string, now: number): void {
  const bytes = Buffer.byteLength(code, "utf8");
  if (bytes > MAX_BUNDLE_BYTES) return;
  deleteCacheEntry(key);
  for (const [candidateKey, candidate] of cache) {
    if (now - candidate.timestamp >= CACHE_TTL_MS) {
      deleteCacheEntry(candidateKey);
    }
  }
  while (
    cache.size >= CACHE_MAX_ENTRIES ||
    (cache.size > 0 && cacheTotalBytes + bytes > CACHE_MAX_BYTES)
  ) {
    const oldestKey = cache.keys().next().value;
    if (oldestKey === undefined) break;
    deleteCacheEntry(oldestKey);
  }
  cache.set(key, { code, bytes, timestamp: now });
  cacheTotalBytes += bytes;
}

export function clearPackageBundleCache(): void {
  cache.clear();
  inFlightBundles.clear();
  cacheTotalBytes = 0;
}

export function getPackageBundleCacheStats() {
  return {
    entries: cache.size,
    bytes: cacheTotalBytes,
    maxEntries: CACHE_MAX_ENTRIES,
    maxBytes: CACHE_MAX_BYTES,
  };
}

function toGlobalName(pkgName: string): string {
  return pkgName.replace(/[^a-zA-Z0-9]/g, "_").replace(/^(\d)/, "_$1");
}

function rewriteCdnPaths(code: string, cdnBase: string, sourceUrl: string): string {
  return code.replace(
    /((?:from|import)\s*["'])([^"']+)(["'])/g,
    (_match, prefix: string, specifier: string, suffix: string) => {
      if (specifier.startsWith("/")) {
        return `${prefix}${cdnBase}${specifier}${suffix}`;
      }
      if (specifier.startsWith(".")) {
        return `${prefix}${new URL(specifier, sourceUrl).href}${suffix}`;
      }
      return `${prefix}${specifier}${suffix}`;
    },
  );
}

function replaceExternalImports(code: string, externals: string[]): string {
  for (const pkgName of externals) {
    const globalName = pkgName === "vue" ? "(globalThis.Vue || globalThis)" : `globalThis.${toGlobalName(pkgName)}`;
    const escaped = pkgName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

    code = code.replace(
      new RegExp(`import\\s*\\{([^}]+)\\}\\s*from\\s*["']https://esm\\.sh/${escaped}@[^"']+["']\\s*;?`, "g"),
      (_match: string, imports: string) => {
        const pairs = imports.split(",").map((s: string) => s.trim()).filter(Boolean);
        const assignments = pairs.map((pair: string) => {
          const parts = pair.split(/\s+as\s+/);
          const original = (parts[0] || "").trim();
          const alias = (parts[1] || parts[0] || "").trim();
          return `${alias} = ${globalName}.${original}`;
        });
        return `const ${assignments.join(", ")};`;
      }
    );

    code = code.replace(
      new RegExp(`import\\s*["']https://esm\\.sh/${escaped}@[^"']+["']\\s*;?`, "g"),
      ""
    );
  }
  return code;
}

async function fetchBundle(cdnBase: string, spec: string, externals: string[]): Promise<string> {
  const entryUrl = `${cdnBase}/${spec}?bundle`;
  let entryRes: Response;
  try {
    entryRes = await fetch(entryUrl, {
      signal: AbortSignal.timeout(CDN_FETCH_TIMEOUT_MS),
    });
  } catch {
    throw createError({ statusCode: 504, statusMessage: "Package CDN request timed out" });
  }
  if (!entryRes.ok) {
    await entryRes.body?.cancel();
    throw createError({ statusCode: entryRes.status, statusMessage: `CDN error: ${entryRes.statusText}` });
  }

  let code = await entryRes.text();
  let sourceUrl = entryUrl;

  if (code.length < 1024) {
    const bundlePath = code.match(/export\s+(?:\*|\{[^}]*\})\s+from\s*["'](\/[^"']+)["']/);
    if (bundlePath?.[1]) {
      sourceUrl = `${cdnBase}${bundlePath[1]}`;
      const bundleRes = await fetch(sourceUrl, {
        signal: AbortSignal.timeout(CDN_FETCH_TIMEOUT_MS),
      }).catch(() => null);
      if (bundleRes?.ok) {
        code = await bundleRes.text();
      } else {
        await bundleRes?.body?.cancel();
      }
    }
  }

  if (Buffer.byteLength(code, "utf8") > MAX_BUNDLE_BYTES) {
    throw createError({ statusCode: 502, statusMessage: "Package bundle exceeds maximum allowed size" });
  }

  code = rewriteCdnPaths(code, cdnBase, sourceUrl);
  code = replaceExternalImports(code, [...externals, "vue"]);

  return code;
}

export default defineEventHandler(async (event) => {
  await requireBridgeAuth(event);

  const query = getQuery(event);
  const packageName = query.name;

  if (!isValidPackageName(packageName)) {
    throw createError({
      statusCode: 400,
      statusMessage: "Valid package name is required",
    });
  }

  let version: string | undefined;
  if (query.version !== undefined && query.version !== "") {
    if (!isValidPackageVersion(query.version)) {
      throw createError({
        statusCode: 400,
        statusMessage: "Invalid package version",
      });
    }
    version = query.version;
  }

  const externals = parseExternalsQuery(query.externals);
  const spec = version ? `${packageName}@${version}` : packageName;
  const cacheKey = `${spec}:${externals.join(",")}`;
  const now = Date.now();

  const cachedCode = getCachedBundle(cacheKey, now);
  if (cachedCode !== null) {
    setHeader(event, "Content-Type", "application/javascript; charset=utf-8");
    setHeader(event, "Cache-Control", version ? "private, max-age=86400" : "private, max-age=300");
    setHeader(event, "X-Cache", "HIT");
    return cachedCode;
  }

  let pending = inFlightBundles.get(cacheKey);
  if (!pending) {
    pending = fetchBundle(CDN_BASE, spec, externals)
      .then((code) => {
        setCachedBundle(cacheKey, code, Date.now());
        return code;
      })
      .finally(() => {
        if (inFlightBundles.get(cacheKey) === pending) {
          inFlightBundles.delete(cacheKey);
        }
      });
    inFlightBundles.set(cacheKey, pending);
  }

  const code = await pending;

  setHeader(event, "Content-Type", "application/javascript; charset=utf-8");
  setHeader(event, "Cache-Control", version ? "private, max-age=86400" : "private, max-age=300");
  setHeader(event, "X-Cache", "MISS");
  return code;
});
