/**
 * Single source of truth for classifying API/network failures.
 *
 * Every request in Granarium funnels through `cachedFetch` or `useApi`, and
 * both route their failures through here. The UI uses the result to replace
 * loading skeletons with one clear error page instead of spinning forever.
 */

export type ApiErrorKind =
  | "offline"
  | "network"
  | "rate-limit"
  | "unauthorized"
  | "not-found"
  | "server"
  | "unknown";

export class ApiError extends Error {
  readonly kind: ApiErrorKind;
  readonly status: number | null;

  constructor(
    message: string,
    opts: { kind?: ApiErrorKind; status?: number | null } = {},
  ) {
    super(message);
    this.name = "ApiError";
    this.status = opts.status ?? null;
    this.kind = opts.kind ?? classifyError(message, this.status);
  }
}

/** True when the browser itself knows there is no connection. */
export function isBrowserOffline(): boolean {
  return typeof navigator !== "undefined" && navigator.onLine === false;
}

/** Kinds that mean "the request never reached GitHub" — worth auto-retrying. */
export function isConnectionError(kind: ApiErrorKind | null | undefined): boolean {
  return kind === "offline" || kind === "network";
}

const RATE_LIMIT_PATTERN =
  /rate[\s-]?limit|secondary rate|api rate|too many requests/i;

const NETWORK_PATTERNS = [
  /failed to fetch/i,
  /fetch failed/i,
  /network\s?error/i,
  /network request failed/i,
  /load failed/i,
  /connection (refused|closed|reset|error)/i,
  /(econnrefused|econnreset|enotfound|etimedout|eai_again|enetunreach|ehostunreach)/i,
  /socket hang up/i,
  /network is unreachable/i,
  /err_(internet_disconnected|network|connection|name_not_resolved)/i,
  /getaddrinfo/i,
  /certificate|ssl|tls/i,
  /timed? ?out/i,
];

function errorText(error: unknown): string {
  if (!error) return "";
  if (typeof error === "string") return error;
  if (error instanceof Error) return `${error.message} ${(error as any).cause?.message ?? ""}`.trim();
  if (typeof error === "object" && "message" in (error as any)) {
    return String((error as any).message ?? "");
  }
  return String(error);
}

function errorStatus(error: unknown, fallback?: number | null): number | null {
  if (typeof fallback === "number") return fallback;
  const status = (error as any)?.status;
  return typeof status === "number" ? status : null;
}

export function classifyError(
  error: unknown,
  statusCode?: number | null,
): ApiErrorKind {
  const status = errorStatus(error, statusCode);
  const raw = errorText(error);

  if (isBrowserOffline()) return "offline";
  if (RATE_LIMIT_PATTERN.test(raw) || status === 429) return "rate-limit";
  if (NETWORK_PATTERNS.some((re) => re.test(raw))) return "network";
  if (status === 404) return "not-found";
  if (status === 401 || status === 403) return "unauthorized";
  if (status !== null && status >= 500) return "server";
  return "unknown";
}

export interface ApiErrorCopy {
  kind: ApiErrorKind;
  status: number | null;
  title: string;
  message: string;
  hint?: string;
  /** Raw technical text, surfaced in muted mono type. */
  detail?: string;
  retryable: boolean;
}

const COPY: Record<ApiErrorKind, Omit<ApiErrorCopy, "kind" | "status" | "detail">> = {
  offline: {
    title: "You're offline",
    message:
      "Granarium can't reach GitHub because this device has no connection. Everything will load again as soon as you're back online.",
    hint: "We retry automatically when the connection returns.",
    retryable: true,
  },
  network: {
    title: "Can't reach GitHub",
    message:
      "The request never made it to GitHub. Its API may be unreachable, or a proxy, VPN, or firewall is blocking the connection.",
    hint: "Check your connection, then try again.",
    retryable: true,
  },
  "rate-limit": {
    title: "GitHub rate limit reached",
    message:
      "Granarium has used up the GitHub API quota for now. Cached pages still work; new data loads once the quota resets.",
    hint: "Sign in with GitHub for a much larger hourly quota.",
    retryable: true,
  },
  unauthorized: {
    title: "GitHub refused the request",
    message:
      "This repository may be private, or the current session no longer has access. Sign in again or check the repo's visibility.",
    retryable: false,
  },
  "not-found": {
    title: "Not found",
    message:
      "GitHub couldn't find this resource. It may have been deleted, renamed, or never existed.",
    retryable: false,
  },
  server: {
    title: "GitHub is having trouble",
    message:
      "The request reached GitHub, but the API returned an error. This is usually temporary.",
    hint: "Try again in a moment.",
    retryable: true,
  },
  unknown: {
    title: "Something went wrong",
    message: "An unexpected error occurred while loading this page.",
    retryable: true,
  },
};

/**
 * Short, human-readable label for compact inline error slots (sidebars,
 * pagination footers, comment panels).
 */
export function errorSummary(error: unknown, statusCode?: number | null): string {
  return describeApiError(error, statusCode).title;
}

/**
 * Turns any thrown value (plus an optional HTTP status) into display copy.
 * Rate-limit errors keep their original message because `cachedFetch` already
 * includes the reset window ("resets in 12m").
 */
export function describeApiError(
  error: unknown,
  statusCode?: number | null,
): ApiErrorCopy {
  const kind = classifyError(error, statusCode);
  const status = errorStatus(error, statusCode);
  const raw = errorText(error).trim();
  const base = COPY[kind];

  const isRateLimit = kind === "rate-limit" && raw.length > 0;
  const isGenericHttpMessage = status !== null && raw === `HTTP ${status}`;
  const showDetail =
    raw.length > 0 &&
    !isRateLimit &&
    !isGenericHttpMessage &&
    (kind === "unknown" || kind === "server" || kind === "unauthorized");

  return {
    kind,
    status,
    title: base.title,
    message: isRateLimit ? raw : base.message,
    hint: base.hint,
    detail: showDetail ? (status ? `HTTP ${status} · ${raw}` : raw) : undefined,
    retryable: base.retryable,
  };
}
