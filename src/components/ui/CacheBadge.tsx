import { ArrowClockwise, Database } from "@phosphor-icons/react";
import { timeAgo } from "../../lib/utils";

/**
 * Shows whether the current data came from the local cache and how old it is,
 * and exposes a manual refresh that bypasses the cache.
 */
export function CacheBadge({
  fromCache,
  stale,
  cachedAt,
  onRefresh,
  refreshing,
  className = "",
}: {
  fromCache?: boolean;
  stale?: boolean;
  cachedAt?: number | null;
  onRefresh?: () => void;
  refreshing?: boolean;
  className?: string;
}) {
  if (!fromCache && !onRefresh) return null;

  const cachedLabel = stale ? "stale" : "cached";
  const age = cachedAt ? timeAgo(new Date(cachedAt).toISOString()) : null;

  return (
    <div className={`flex items-center gap-2 ${className}`}>
      {fromCache && (
        <span
          title={
            cachedAt
              ? `Served from the local cache, written ${age}`
              : "Served from the local cache"
          }
          className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-1 text-[10px] font-medium transition-colors duration-300 ${
            stale
              ? "border-amber-400/25 bg-amber-400/[0.06] text-amber-400/80"
              : "border-border bg-secondary/40 text-muted-foreground/60"
          }`}
        >
          <Database weight="bold" className="w-3 h-3" />
          {cachedLabel}
          {age && <span className="opacity-60">· {age}</span>}
        </span>
      )}

      {onRefresh && (
        <button
          onClick={onRefresh}
          disabled={refreshing}
          title="Refresh (bypass cache)"
          className="inline-flex items-center gap-1.5 rounded-full border border-border px-2.5 py-1 text-[10px] font-medium text-muted-foreground/70 transition-colors duration-300 hover:text-foreground/85 hover:border-muted-foreground/30 disabled:opacity-50"
        >
          <ArrowClockwise
            weight="bold"
            className={`w-3 h-3 ${refreshing ? "animate-spin" : ""}`}
          />
          Refresh
        </button>
      )}
    </div>
  );
}
