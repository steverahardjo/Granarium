import { Circle, Lock, Star, FolderOpen } from "@phosphor-icons/react";
import { Skeleton } from "../ui/Skeleton";
import { timeAgo } from "../../lib/utils";
import type { CachedRepo } from "../../lib/repoIndex";

/**
 * Shortcut list of repositories this browser has already opened, straight out of
 * the IndexedDB cache — zero GitHub requests, works offline. Shared by the
 * landing screen and the signed-in home screen.
 */
export function CachedRepos({
  repos,
  onOpen,
  className = "",
}: {
  /** `null` while the cache read is in flight. */
  repos: CachedRepo[] | null;
  onOpen: (owner: string, repo: string) => void;
  className?: string;
}) {
  if (repos === null) {
    return (
      <div className={`space-y-1 ${className}`} aria-busy>
        {Array.from({ length: 3 }).map((_, i) => (
          <div
            key={i}
            className="flex items-center gap-3 rounded-xl border border-border/60 bg-card px-4 py-3"
          >
            <Skeleton className="w-4 h-4 rounded shrink-0" />
            <div className="flex-1 min-w-0 space-y-2">
              <Skeleton className="h-3.5 w-40 rounded" />
              <Skeleton className="h-3 w-2/3 rounded" />
            </div>
          </div>
        ))}
      </div>
    );
  }

  if (repos.length === 0) {
    return (
      <div className={`rounded-xl border border-dashed border-border/70 px-4 py-8 text-center ${className}`}>
        <FolderOpen weight="bold" className="w-5 h-5 text-muted-foreground/25 mx-auto mb-2" />
        <p className="text-xs text-muted-foreground/60">
          Nothing opened yet in this browser.
        </p>
        <p className="mt-1 text-[11px] text-muted-foreground/40">
          Repos you open are cached locally and land here for one-click access.
        </p>
      </div>
    );
  }

  return (
    <ul className={`space-y-1 ${className}`}>
      {repos.map((entry) => (
        <li key={entry.fullName}>
          <button
            type="button"
            onClick={() => onOpen(entry.owner, entry.repo)}
            aria-label={`Open ${entry.fullName}`}
            className="w-full text-left flex items-center gap-3 px-4 py-2.5 rounded-xl
              bg-card border border-border hover:bg-secondary
              focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-foreground/25
              transition-all duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] group"
          >
            <span className="shrink-0 text-muted-foreground/60 group-hover:text-foreground/70 transition-colors duration-300">
              {entry.isPrivate ? (
                <Lock weight="bold" className="w-4 h-4" />
              ) : (
                <FolderOpen weight="bold" className="w-4 h-4" />
              )}
            </span>

            <span className="flex-1 min-w-0">
              <span className="block truncate text-sm font-medium text-foreground/85 group-hover:text-foreground transition-colors">
                {entry.fullName}
              </span>
              {entry.description && (
                <span className="block truncate text-[11px] text-muted-foreground/50 mt-0.5">
                  {entry.description}
                </span>
              )}
            </span>

            <span className="hidden sm:flex items-center gap-3 shrink-0 text-[11px] text-muted-foreground/55">
              {entry.language && (
                <span className="flex items-center gap-1">
                  <Circle weight="fill" className="w-1.5 h-1.5" />
                  {entry.language}
                </span>
              )}
              {entry.stars !== null && (
                <span className="flex items-center gap-1">
                  <Star weight="bold" className="w-3 h-3" />
                  {entry.stars.toLocaleString()}
                </span>
              )}
            </span>

            <span
              className={`shrink-0 text-[10px] tabular-nums ${entry.stale ? "text-amber-400/70" : "text-muted-foreground/40"}`}
              title={
                entry.stale
                  ? "Cached copy has expired — it will refetch when opened"
                  : "Cached locally, no request needed to open"
              }
            >
              {entry.cachedAt ? timeAgo(new Date(entry.cachedAt).toISOString()) : "cached"}
              {entry.stale ? " · stale" : ""}
            </span>
          </button>
        </li>
      ))}
    </ul>
  );
}
