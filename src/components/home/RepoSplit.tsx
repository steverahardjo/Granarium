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
 * the selected repository opens a detail card in a column to its right, which
 * grows from nothing so the list only gives up the room it has to.
 *
 * Nothing here fetches. Clicking a row selects it; clicking the selected row
 * again (or the panel's primary button) opens the repository, so the old
 * one-click path is still one click away and the list stays a directory rather
 * than a set of links.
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
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  // Keep the last selection rendered while the column collapses, so the card
  // fades out instead of vanishing a frame before the animation starts.
  const lastEntry = useRef<RepoEntry | null>(null);

  const selected = entries?.find((entry) => entry.key === selectedKey) ?? null;

  useEffect(() => {
    if (selected) lastEntry.current = selected;
  }, [selected]);

  // A tab switch or a refetch can take the selected repo out of the list.
  useEffect(() => {
    if (selectedKey && entries && !entries.some((entry) => entry.key === selectedKey)) {
      setSelectedKey(null);
    }
  }, [entries, selectedKey]);

  useEffect(() => {
    if (!selected) return;
    if (!window.matchMedia("(max-width: 1023px)").matches) return;
    panelRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [selected]);

  const open = (entry: RepoEntry) => onOpen(entry.owner, entry.repo);
  const shown = selected ?? lastEntry.current;

  return (
    <div
      className={`lg:grid lg:grid-cols-[minmax(0,1fr)_var(--repo-detail)] lg:items-start lg:gap-3 lg:transition-[grid-template-columns] ${EASE} ${className}`}
      style={{ "--repo-detail": selected ? DETAIL_WIDTH : "0px" } as React.CSSProperties}
    >
      <div className="min-w-0">
        {entries === null ? (
          <RowSkeletons />
        ) : entries.length === 0 ? (
          empty
        ) : (
          <ul className="space-y-1">
            {entries.map((entry) => {
              const isSelected = entry.key === selectedKey;
              return (
                <li key={entry.key}>
                  <button
                    type="button"
                    onClick={() => (isSelected ? open(entry) : setSelectedKey(entry.key))}
                    aria-expanded={isSelected}
                    aria-controls="repo-detail"
                    aria-label={
                      isSelected ? `Open ${entry.fullName}` : `Show details for ${entry.fullName}`
                    }
                    className={`group flex w-full items-center gap-3 rounded-xl border border-border px-4 py-2.5 text-left ring-1 transition-all duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-foreground/25 ${
                      isSelected
                        ? "bg-surface-hover ring-brand/40"
                        : "bg-card ring-transparent hover:bg-secondary"
                    }`}
                  >
                    <span
                      className={`shrink-0 transition-colors duration-300 ${
                        isSelected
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
                        isSelected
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

      {/* The column is 0 px wide until something is selected; `overflow-hidden`
          plus the pinned inner width keeps the card from reflowing mid-animation. */}
      <div
        ref={panelRef}
        className="mt-3 min-w-0 overflow-hidden lg:sticky lg:top-20 lg:mt-0 lg:self-start"
      >
        <div
          className={`transition-opacity duration-300 ease-out lg:w-[22rem] ${
            selected ? "opacity-100" : "pointer-events-none opacity-0"
          }`}
        >
          {shown && <RepoDetail entry={shown} onOpen={() => open(shown)} onClose={() => setSelectedKey(null)} />}
        </div>
      </div>
    </div>
  );
}
