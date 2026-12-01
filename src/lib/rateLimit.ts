import { getRateLimit, setRateLimit } from "./cache";

export interface RateLimitInfo {
  remaining: number;
  limit: number;
  /** Unix timestamp (seconds) when the quota resets. */
  reset: number;
  /** Client-side time the info was received (ms since epoch). */
  fetchedAt?: number;
}

const LOW_AUTH = 50;
const LOW_ANON = 5;
const CRITICAL_AUTH = 10;
const CRITICAL_ANON = 2;

/** Fetch the latest snapshot captured by the server from GitHub's headers. */
export async function refreshRateLimit(): Promise<RateLimitInfo | null> {
  try {
    const res = await fetch("/api/rate-limit");
    if (!res.ok) return null;
    const json = (await res.json()) as {
      rateLimit?: { remaining: number; limit: number; reset: number } | null;
    };
    const rl = json.rateLimit;
    if (!rl || !Number.isFinite(rl.remaining)) return null;

    await setRateLimit({ remaining: rl.remaining, reset: rl.reset, limit: rl.limit });
    return { ...rl, fetchedAt: Date.now() };
  } catch {
    return null;
  }
}

/** Read the last snapshot stored in IndexedDB without hitting the network. */
export async function readStoredRateLimit(): Promise<RateLimitInfo | null> {
  const stored = await getRateLimit();
  if (!stored) return null;
  return { ...stored, fetchedAt: Date.now() };
}

export interface RateLimitState {
  info: RateLimitInfo | null;
  exhausted: boolean;
  resetInMs: number;
}

export function rateLimitState(info: RateLimitInfo | null): RateLimitState {
  if (!info) return { info: null, exhausted: false, resetInMs: 0 };
  const resetInMs = Math.max(0, info.reset * 1000 - Date.now());
  return { info, exhausted: info.remaining <= 0 && resetInMs > 0, resetInMs };
}

/**
 * Adaptive TTL multiplier: the closer we are to exhaustion, the longer cached
 * data stays valid so we spend fewer requests.
 */
export function rateLimitTTLMultiplier(
  info: RateLimitInfo | null,
  authenticated: boolean,
): number {
  if (!info) return 1;
  const low = authenticated ? LOW_AUTH : LOW_ANON;
  const critical = authenticated ? CRITICAL_AUTH : CRITICAL_ANON;
  if (info.remaining <= 0) return 10;
  if (info.remaining <= critical) return 5;
  if (info.remaining <= low) return 3;
  return 1;
}

export function formatResetIn(ms: number): string {
  if (ms <= 0) return "now";
  const mins = Math.ceil(ms / 60_000);
  if (mins < 60) return `${mins}m`;
  const hours = Math.floor(mins / 60);
  const rest = mins % 60;
  return rest > 0 ? `${hours}h ${rest}m` : `${hours}h`;
}
