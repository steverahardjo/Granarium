import { useEffect, useRef, useState } from "react";
import { CaretRight, Circle, FolderOpen, Lock, Star } from "@phosphor-icons/react";
import { Skeleton } from "../ui/Skeleton";
import type { RepoEntry } from "../../lib/repoEntry";

function RowSkeletons() {
  return (
    <div className="space-y-1" aria-busy>
      {Array.from({ length: 6 }).map((_, i) => (
        <div
          key={i}
          className="flex items-center gap-3 rounded-xl border border-border/60 bg-card px-4 py-3"
        >
          <Skeleton className="h-4 w-4 shrink-0 rounded" />
          <div className="min-w-0 flex-1 space-y-2">
            <Skeleton className="h-3.5 w-40 rounded" />
            <Skeleton className="h-3 w-2/3 rounded" />
          </div>
        </div>
      ))}
    </div>
  );
}

/**
 * The dashboard's repo list. It owns no detail UI of its own: it reports which
 * row is active (hover, focus, or click) and the page renders that entry in the
 * right-hand inspector column, so the list keeps its full width.
 *
 * Nothing here fetches. A click pins the row — the pinned row opens the
 * repository on a second click, which is also the only way in on touch, where
 * there is no hover. Hover is cleared when the pointer leaves the list, never
 * per row, so moving from a row to the inspector does not drop the preview.
 */
export function RepoSplit({
  entries,
  onOpen,
  onActiveChange,
  empty,
  className = "",
}: {
  /** `null` while the source is still loading. */
  entries: RepoEntry[] | null;
  onOpen: (owner: string, repo: string) => void;
  /** Fires with the previewed row (and its element, for anchoring), or `null`. */
  onActiveChange?: (entry: RepoEntry | null, row: HTMLElement | null) => void;
  empty?: React.ReactNode;
  className?: string;
}) {
  /** Clicked row: survives the pointer leaving, so the inspector can be used. */
  const [pinnedKey, setPinnedKey] = useState<string | null>(null);
  /** Row under the pointer or keyboard focus — a preview, not a commitment. */
  const [hoverKey, setHoverKey] = useState<string | null>(null);

  /** Row elements, so the page can line the inspector card up with the row. */
  const rowRefs = useRef(new Map<string, HTMLButtonElement>());

  const activeKey = hoverKey ?? pinnedKey;
  const active = entries?.find((entry) => entry.key === activeKey) ?? null;

  useEffect(() => {
    const row = activeKey ? rowRefs.current.get(activeKey) ?? null : null;
    onActiveChange?.(active, row);
  }, [active, activeKey, onActiveChange]);

  useEffect(() => () => onActiveChange?.(null, null), [onActiveChange]);

  // A tab switch or a refetch can take the active repo out of the list.
  useEffect(() => {
    if (!entries) return;
    const present = new Set(entries.map((entry) => entry.key));
    if (pinnedKey && !present.has(pinnedKey)) setPinnedKey(null);
    if (hoverKey && !present.has(hoverKey)) setHoverKey(null);
  }, [entries, pinnedKey, hoverKey]);

  return (
    <div
      onMouseLeave={() => setHoverKey(null)}
      className={className}
    >
      {entries === null ? (
        <RowSkeletons />
      ) : entries.length === 0 ? (
        empty
      ) : (
        <ul className="space-y-1">
          {entries.map((entry) => {
            const isActive = entry.key === activeKey;
            const isPinned = entry.key === pinnedKey;
            return (
              <li key={entry.key}>
                <button
                  type="button"
                  ref={(el) => {
                    if (el) rowRefs.current.set(entry.key, el);
                    else rowRefs.current.delete(entry.key);
                  }}
                  onMouseEnter={() => setHoverKey(entry.key)}
                  onFocus={() => setHoverKey(entry.key)}
                  onClick={() => (isPinned ? onOpen(entry.owner, entry.repo) : setPinnedKey(entry.key))}
                  aria-expanded={isActive}
                  aria-controls="repo-inspector"
                  aria-label={
                    isPinned ? `Open ${entry.fullName}` : `Show details for ${entry.fullName}`
                  }
                  className={`group flex w-full items-center gap-3 rounded-xl border border-border px-4 py-2.5 text-left ring-1 transition-all duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-foreground/25 ${
                    isActive
                      ? "bg-surface-hover ring-brand/40"
                      : "bg-card ring-transparent hover:bg-secondary"
                  }`}
                >
                  <span
                    className={`shrink-0 transition-colors duration-300 ${
                      isActive
                        ? "text-accent-foreground/70"
                        : "text-muted-foreground/60 group-hover:text-foreground/70"
                    }`}
                  >
                    {entry.isPrivate ? (
                      <Lock weight="bold" className="h-4 w-4" />
                    ) : (
                      <FolderOpen weight="bold" className="h-4 w-4" />
                    )}
                  </span>

                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium text-foreground/85 transition-colors group-hover:text-foreground">
                      {entry.fullName}
                    </span>
                    {entry.description && (
                      <span className="mt-0.5 block truncate text-[11px] text-muted-foreground/50">
                        {entry.description}
                      </span>
                    )}
                  </span>

                  <span className="hidden shrink-0 items-center gap-3 text-[11px] text-muted-foreground/55 sm:flex">
                    {entry.language && (
                      <span className="flex items-center gap-1">
                        <Circle weight="fill" className="h-1.5 w-1.5" />
                        {entry.language}
                      </span>
                    )}
                    {entry.stars !== null && (
                      <span className="flex items-center gap-1">
                        <Star weight="bold" className="h-3 w-3" />
                        {entry.stars.toLocaleString()}
                      </span>
                    )}
                  </span>

                  {entry.stale && (
                    <span
                      aria-hidden
                      title="Cached copy has expired — it will refetch when opened"
                      className="h-1.5 w-1.5 shrink-0 rounded-full bg-amber-400/70"
                    />
                  )}

                  <CaretRight
                    weight="bold"
                    aria-hidden
                    className={`h-3 w-3 shrink-0 transition-all duration-300 ${
                      isActive
                        ? "translate-x-0.5 text-accent-foreground/70"
                        : "text-muted-foreground/25 group-hover:text-muted-foreground/50"
                    }`}
                  />
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
