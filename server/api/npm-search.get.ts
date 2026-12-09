import { createError, defineEventHandler, getQuery } from "h3";
import { $fetch } from "ofetch";
import { requireBridgeAuth } from "../utils/bridge-auth";

interface NpmPackage {
  package: {
    name: string;
    version: string;
    description?: string;
    keywords?: string[];
    links?: {
      npm?: string;
      homepage?: string;
      repository?: string;
    };
    author?: {
      name?: string;
    };
    publisher?: {
      username?: string;
    };
    date?: string;
  };
  score?: {
    final?: number;
    detail?: {
      quality?: number;
      popularity?: number;
      maintenance?: number;
    };
  };
  searchScore?: number;
  flags?: {
    unstable?: boolean;
  };
}

interface NpmSearchResponse {
  objects: NpmPackage[];
  total: number;
  time: string;
}

interface CachedNpmSearchResult {
  payload: {
    success: true;
    data: Array<{
      name: string;
      version: string;
      description: string;
      keywords: string[];
      author: string;
      date: string | undefined;
      score: number;
      popularity: number;
      quality: number;
      maintenance: number;
      searchScore: number;
      links: {
        npm: string;
        homepage: string | undefined;
        repository: string | undefined;
      };
    }>;
    total: number;
  };
  expiresAt: number;
}

const NPM_SEARCH_TIMEOUT_MS = 10_000;
const NPM_SEARCH_CACHE_TTL_MS = 60_000;
const NPM_SEARCH_CACHE_MAX_ENTRIES = 100;
const MAX_SEARCH_TERM_LENGTH = 100;

const searchCache = new Map<string, CachedNpmSearchResult>();

export function clearNpmSearchCache(): void {
  searchCache.clear();
}

export default defineEventHandler(async (event) => {
  await requireBridgeAuth(event);

  const query = getQuery(event);
  const rawSearchTerm = typeof query.q === "string" ? query.q.trim() : "";

  if (rawSearchTerm.length < 2 || rawSearchTerm.length > MAX_SEARCH_TERM_LENGTH) {
    throw createError({
      statusCode: 400,
      statusMessage: "Search term must be between 2 and 100 characters",
    });
  }

  const cacheKey = rawSearchTerm.toLowerCase();
  const now = Date.now();
  const cached = searchCache.get(cacheKey);
  if (cached && cached.expiresAt > now) {
    searchCache.delete(cacheKey);
    searchCache.set(cacheKey, cached);
    return cached.payload;
  }
  if (cached) searchCache.delete(cacheKey);

  try {
    const response = await $fetch<NpmSearchResponse>(
      "https://registry.npmjs.org/-/v1/search",
      {
        timeout: NPM_SEARCH_TIMEOUT_MS,
        query: {
          text: rawSearchTerm,
          size: 10,
          quality: 0.5,
          popularity: 0.8,
          maintenance: 0.3,
        },
      }
    );

    const packages = (response.objects || []).map((obj) => ({
      name: obj.package.name,
      version: obj.package.version,
      description: obj.package.description || "",
      keywords: obj.package.keywords || [],
      author: obj.package.author?.name || obj.package.publisher?.username || "Unknown",
      date: obj.package.date,
      score: obj.score?.final || 0,
      popularity: obj.score?.detail?.popularity || 0,
      quality: obj.score?.detail?.quality || 0,
      maintenance: obj.score?.detail?.maintenance || 0,
      searchScore: obj.searchScore || 0,
      links: {
        npm: `https://www.npmjs.com/package/${obj.package.name}`,
        homepage: obj.package.links?.homepage,
        repository: obj.package.links?.repository,
      },
    }));

    packages.sort((a, b) => {
      const scoreA = a.searchScore * 0.7 + a.score * 0.3;
      const scoreB = b.searchScore * 0.7 + b.score * 0.3;
      return scoreB - scoreA;
    });

    const payload: CachedNpmSearchResult["payload"] = {
      success: true,
      data: packages,
      total: response.total,
    };

    if (searchCache.size >= NPM_SEARCH_CACHE_MAX_ENTRIES) {
      const oldestKey = searchCache.keys().next().value;
      if (oldestKey !== undefined) searchCache.delete(oldestKey);
    }
    searchCache.set(cacheKey, {
      payload,
      expiresAt: Date.now() + NPM_SEARCH_CACHE_TTL_MS,
    });

    return payload;
  } catch (error: unknown) {
    console.error("NPM search error:", error);
    throw createError({
      statusCode: 502,
      statusMessage: "Failed to search NPM packages",
    });
  }
});
