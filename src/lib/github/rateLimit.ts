export interface RateLimitSnapshot {
  limit: number;
  remaining: number;
  used: number;
  /** Unix timestamp (seconds) when the quota resets. */
  reset: number;
  /** When this snapshot was recorded (ms since epoch). */
  updatedAt: number;
}

type HeaderBag = Record<string, string | number | undefined>;

let snapshot: RateLimitSnapshot | null = null;

function readNumber(headers: HeaderBag, name: string): number | null {
  const raw = headers[name] ?? headers[name.toLowerCase()];
  if (raw === undefined) return null;
  const value = Number(raw);
  return Number.isFinite(value) ? value : null;
}

/**
 * Capture GitHub's rate-limit headers from any API response. Called from an
 * Octokit `after` hook, so every proxied request keeps the snapshot fresh.
 */
export function recordRateLimitHeaders(headers: HeaderBag | null | undefined): void {
  if (!headers) return;
  const limit = readNumber(headers, "x-ratelimit-limit");
  const remaining = readNumber(headers, "x-ratelimit-remaining");
  if (limit === null || remaining === null) return;

  const used = readNumber(headers, "x-ratelimit-used") ?? Math.max(0, limit - remaining);
  const reset = readNumber(headers, "x-ratelimit-reset") ?? 0;

  snapshot = { limit, remaining, used, reset, updatedAt: Date.now() };
}

export function getRateLimitSnapshot(): RateLimitSnapshot | null {
  return snapshot;
}
