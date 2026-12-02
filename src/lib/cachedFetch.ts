import { cacheGetStale, cacheSet, getRateLimit, isAuthenticated } from "./cache";
import { fetchBus } from "./fetchBus";
import { formatResetIn, rateLimitState, rateLimitTTLMultiplier } from "./rateLimit";
import { ApiError, isBrowserOffline } from "./apiError";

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
  | "user_repos"
  | "user_profile"
  | "notifications";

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
  user_profile:  { authenticated: 2 * 60_000,  unauthenticated: 5 * 60_000 },
  notifications: { authenticated: 1 * 60_000,  unauthenticated: 2 * 60_000 },
};

export function getCacheTTL(category: CacheCategory): number {
  const c = TTL[category];
  return isAuthenticated() ? c.authenticated : c.unauthenticated;
}

/**
 * Base TTL multiplied by how scarce our remaining GitHub quota is. When the
 * quota is low we keep cached entries around longer to spend fewer requests.
 */
async function getAdaptiveTTL(category: CacheCategory): Promise<number> {
  const base = getCacheTTL(category);
  if (base === 0) return 0;
  const stored = await getRateLimit();
  const multiplier = rateLimitTTLMultiplier(stored, isAuthenticated());
  return base * multiplier;
}

function normalizeKey(url: string): string {
  const u = new URL(url, window.location.origin);
  u.searchParams.sort();
  return u.pathname + u.search;
}

export interface CachedResult<T> {
  data: T;
  fromCache: boolean;
  stale?: boolean;
  /** When the cached value was written (ms since epoch). */
  cachedAt?: number;
}

const refreshLocks = new Map<string, Promise<void>>();

/**
 * Converts a non-ok response into an `ApiError` carrying the HTTP status, using
 * the server's `{ error }` payload when present so the UI can show something
 * readable instead of a raw HTML/JSON blob.
 */
async function responseToApiError(res: Response): Promise<ApiError> {
  let message = "";
  try {
    message = (await res.text()).trim();
  } catch {
    /* body unavailable — fall back to the status */
  }

  if (message) {
    try {
      const parsed = JSON.parse(message);
      if (typeof parsed?.error === "string") message = parsed.error;
      else if (typeof parsed?.message === "string") message = parsed.message;
    } catch {
      /* not JSON — keep the raw text, truncated to stay readable */
      message = message.slice(0, 200);
    }
  }

  return new ApiError(message || `HTTP ${res.status}`, { status: res.status });
}

async function fetchAndCache<T>(
  url: string,
  key: string,
  category: CacheCategory,
  init?: RequestInit,
): Promise<T> {
  const ttl = await getAdaptiveTTL(category);

  let res: Response;
  try {
    res = await fetch(url, init);
  } catch (e: any) {
    if (e?.name === "AbortError") throw e;
    throw new ApiError(e?.message || "Network request failed", {
      kind: isBrowserOffline() ? "offline" : "network",
    });
  }

  if (!res.ok) throw await responseToApiError(res);

  const data = (await res.json().catch(() => {
    throw new ApiError("Unexpected response from the server", {
      kind: "server",
      status: res.status,
    });
  })) as T;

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

  return data;
}

function revalidate(url: string, key: string, category: CacheCategory): Promise<void> {
  const existing = refreshLocks.get(key);
  if (existing) return existing;

  const p = (async () => {
    try {
      await fetchAndCache<unknown>(url, key, category);
      console.log(DTAG, "REVALIDATED", category, key);
    } catch (e) {
      console.warn(DTAG, "REVALIDATE FAILED", category, key, e);
    } finally {
      refreshLocks.delete(key);
    }
  })();

  refreshLocks.set(key, p);
  return p;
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
  const limit = rateLimitState(await getRateLimit());

  if (bypassCache) {
    console.log(DTAG, "BYPASS", category, key);
  }

  if (!bypassCache) {
    const cached = await cacheGetStale<T>(key);
    if (cached !== null) {
      if (cached.stale) {
        // Do not spend a request while the quota is exhausted.
        if (!limit.exhausted) void revalidate(url, key, category);
        console.log(DTAG, "STALE HIT", category, `(ttl: ${(ttl / 1000).toFixed(0)}s, auth: ${authed})`);
        return { data: cached.data, fromCache: true, stale: true, cachedAt: cached.cachedAt };
      }
      console.log(DTAG, "CACHE HIT", category, `(ttl: ${(ttl / 1000).toFixed(0)}s, auth: ${authed})`);
      return { data: cached.data, fromCache: true, cachedAt: cached.cachedAt };
    }
  }

  if (limit.exhausted) {
    throw new ApiError(
      `GitHub API rate limit exhausted — resets in ${formatResetIn(limit.resetInMs)}`,
      { kind: "rate-limit", status: 403 },
    );
  }

  if (isBrowserOffline()) {
    throw new ApiError("This device is offline", { kind: "offline" });
  }

  fetchBus.start();
  console.log(DTAG, "FETCH", category, key);
  try {
    const data = await fetchAndCache<T>(url, key, category, init);
    return { data, fromCache: false, cachedAt: Date.now() };
  } finally {
    fetchBus.done();
  }
}
