import { cacheGet, cacheSet, isAuthenticated } from "./cache";

const DTAG = "[granarium-cache]";

export type CacheCategory =
  | "repo_meta"
  | "tree"
  | "blob"
  | "commits"
  | "commit_detail"
  | "commit_graph"
  | "issues"
  | "pulls"
  | "branches"
  | "refs"
  | "user_repos";

interface TTLConfig {
  authenticated: number;
  unauthenticated: number;
}

const TTL: Record<CacheCategory, TTLConfig> = {
  repo_meta:     { authenticated: 2 * 60_000,  unauthenticated: 10 * 60_000 },
  tree:          { authenticated: 2 * 60_000,  unauthenticated: 10 * 60_000 },
  blob:          { authenticated: 15 * 60_000, unauthenticated: 30 * 60_000 },
  commits:       { authenticated: 1 * 60_000,  unauthenticated: 5 * 60_000 },
  commit_detail: { authenticated: 5 * 60_000,  unauthenticated: 15 * 60_000 },
  commit_graph:  { authenticated: 2 * 60_000,  unauthenticated: 10 * 60_000 },
  issues:        { authenticated: 1 * 60_000,  unauthenticated: 5 * 60_000 },
  pulls:         { authenticated: 1 * 60_000,  unauthenticated: 5 * 60_000 },
  branches:      { authenticated: 2 * 60_000,  unauthenticated: 10 * 60_000 },
  refs:          { authenticated: 2 * 60_000,  unauthenticated: 10 * 60_000 },
  user_repos:    { authenticated: 2 * 60_000,  unauthenticated: 0 },
};

export function getCacheTTL(category: CacheCategory): number {
  const c = TTL[category];
  return isAuthenticated() ? c.authenticated : c.unauthenticated;
}

function normalizeKey(url: string): string {
  const u = new URL(url, window.location.origin);
  u.searchParams.sort();
  return u.pathname + u.search;
}

export interface CachedResult<T> {
  data: T;
  fromCache: boolean;
}

export async function cachedFetch<T>(
  url: string,
  category: CacheCategory,
  init?: RequestInit,
  bypassCache = false,
): Promise<CachedResult<T>> {
  const key = normalizeKey(url);
  const authed = isAuthenticated();
  const ttl = getCacheTTL(category);

  if (bypassCache) {
    console.log(DTAG, "BYPASS", category, key);
  }

  if (!bypassCache) {
    const cached = await cacheGet<T>(key);
    if (cached !== null) {
      console.log(DTAG, "CACHE HIT", category, `(ttl: ${(ttl / 1000).toFixed(0)}s, auth: ${authed})`);
      return { data: cached, fromCache: true };
    }
  }

  console.log(DTAG, "FETCH", category, key);
  const res = await fetch(url, init);
  if (!res.ok) {
    const msg = `HTTP ${res.status}`;
    try { const b = await res.text(); throw new Error(b || msg); } catch { throw new Error(msg); }
  }

  const data = (await res.json()) as T;

  if (ttl > 0) {
    try {
      await cacheSet(key, data, ttl);
      console.log(DTAG, "CACHE SET", category, `(ttl: ${(ttl / 1000).toFixed(0)}s)`, key);
    } catch (e) {
      console.error(DTAG, "CACHE SET FAILED", category, key, e);
    }
  } else {
    console.log(DTAG, "NO-CACHE", category, "(ttl=0)", key);
  }

  return { data, fromCache: false };
}
