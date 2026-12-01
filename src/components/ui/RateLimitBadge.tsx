import { Gauge } from "@phosphor-icons/react";
import { useRateLimit } from "../../lib/hooks/useRateLimit";
import { formatResetIn, rateLimitState } from "../../lib/rateLimit";

/**
 * Compact GitHub API quota indicator. Hidden until a snapshot is available;
 * turns amber when the quota is low and red when it is exhausted.
 */
export function RateLimitBadge({ className = "" }: { className?: string }) {
  const { info } = useRateLimit();
  if (!info) return null;

  const { exhausted, resetInMs } = rateLimitState(info);
  const ratio = info.limit > 0 ? info.remaining / info.limit : 0;
  const low = !exhausted && ratio <= 0.15;

  const tone = exhausted
    ? "text-red-400/80 border-red-400/25 bg-red-400/[0.06]"
    : low
      ? "text-amber-400/80 border-amber-400/25 bg-amber-400/[0.06]"
      : "text-muted-foreground/55 border-border bg-secondary/40";

  const title = exhausted
    ? `GitHub API rate limit exhausted — resets in ${formatResetIn(resetInMs)}`
    : `${info.remaining.toLocaleString()} of ${info.limit.toLocaleString()} GitHub API requests remaining · resets in ${formatResetIn(resetInMs)}`;

  return (
    <span
      title={title}
      className={`hidden sm:inline-flex items-center gap-1.5 rounded-full border px-2 py-1 text-[10px] font-mono tabular-nums transition-colors duration-300 ${tone} ${className}`}
    >
      <Gauge weight="bold" className="w-3 h-3" />
      {info.remaining.toLocaleString()}
      <span className="opacity-50">/ {info.limit.toLocaleString()}</span>
    </span>
  );
}
