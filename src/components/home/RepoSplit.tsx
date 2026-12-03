import { useEffect, useRef, useState } from "react";
import { CaretRight, Circle, FolderOpen, Lock, Star } from "@phosphor-icons/react";
import { RepoDetail } from "./RepoDetail";
import { Skeleton } from "../ui/Skeleton";
import type { RepoEntry } from "../../lib/repoEntry";

/** Panel width; also the width the panel content is pinned to while it opens. */
const DETAIL_WIDTH = "22rem";
const EASE = "duration-300 ease-[cubic-bezier(0.32,0.72,0,1)]";

function RowSkeletons() {
  return (
    <div className="space-y-1" aria-busy>
      {Array.from({ length: 3 }).map((_, i) => (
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
 * The dashboard's repo list, master–detail: the list keeps the left column and
 * the row under the pointer opens a detail card in a column to its right, which
 * grows from nothing so the list only gives up the room it has to.
 *
 * Nothing here fetches. Hovering (or focusing) a row previews it; clicking pins
 * the card, and clicking the pinned row again — or the card's primary button —
 * opens the repository, so the old one-click path is still one click away.
 *
 * Hover is cleared when the pointer leaves the whole grid, never per row: the
 * card opening narrows the list, and a per-row leave would drop the card the
 * moment the cursor lands on the panel.
 *
 * Below `lg` there is no room for a second column: the detail card stacks under
 * the list and is scrolled into view on selection.
 */
export function RepoSplit({
  entries,
  onOpen,
  empty,
  className = "",
}: {
  /** `null` while the source is still loading. */
  entries: RepoEntry[] | null;
  onOpen: (owner: string, repo: string) => void;
  empty?: React.ReactNode;
  className?: string;
}) {
  /** Clicked row: survives the pointer leaving, so the card can be used. */
  const [pinnedKey, setPinnedKey] = useState<string | null>(null);
  /** Row under the pointer or keyboard focus — a preview, not a commitment. */
  const [hoverKey, setHoverKey] = useState<string | null>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  // Keep the last card rendered while the column collapses, so it fades out
  // instead of vanishing a frame before the animation starts.
  const lastEntry = useRef<RepoEntry | null>(null);

  const activeKey = hoverKey ?? pinnedKey;
  const active = entries?.find((entry) => entry.key === activeKey) ?? null;

  useEffect(() => {
    if (active) lastEntry.current = active;
  }, [active]);

  // A tab switch or a refetch can take the active repo out of the list.
  useEffect(() => {
    if (!entries) return;
    const present = new Set(entries.map((entry) => entry.key));
    if (pinnedKey && !present.has(pinnedKey)) setPinnedKey(null);
    if (hoverKey && !present.has(hoverKey)) setHoverKey(null);
  }, [entries, pinnedKey, hoverKey]);

  useEffect(() => {
    if (!active) return;
    if (!window.matchMedia("(max-width: 1023px)").matches) return;
    panelRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [active]);

  const open = (entry: RepoEntry) => onOpen(entry.owner, entry.repo);
  const shown = active ?? lastEntry.current;
  const hide = () => {
    setPinnedKey(null);
    setHoverKey(null);
  };

  return (
    <div
      onMouseLeave={() => setHoverKey(null)}
      onBlur={(e) => {
        // Tabbing out of the section closes the preview; focus moving into the
        // card itself (the open button) must not.
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setHoverKey(null);
      }}
      className={`lg:grid lg:grid-cols-[minmax(0,1fr)_var(--repo-detail)] lg:items-start lg:gap-3 lg:transition-[grid-template-columns] ${EASE} ${className}`}
      style={{ "--repo-detail": active ? DETAIL_WIDTH : "0px" } as React.CSSProperties}
    >
      <div className="min-w-0">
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
                    onMouseEnter={() => setHoverKey(entry.key)}
                    onFocus={() => setHoverKey(entry.key)}
                    onClick={() => (isPinned ? open(entry) : setPinnedKey(entry.key))}
                    aria-expanded={isActive}
                    aria-controls="repo-detail"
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

      {/* The column is 0 px wide until a row is previewed or pinned;
          `overflow-hidden` plus the fixed inner width keeps the card from
          reflowing mid-animation. */}
      <div
        ref={panelRef}
        className="mt-3 min-w-0 overflow-hidden lg:sticky lg:top-20 lg:mt-0 lg:self-start"
      >
        <div
          className={`transition-opacity duration-300 ease-out lg:w-[22rem] ${
            active ? "opacity-100" : "pointer-events-none opacity-0"
          }`}
        >
          {shown && <RepoDetail entry={shown} onOpen={() => open(shown)} onClose={hide} />}
        </div>
      </div>
    </div>
  );
}
