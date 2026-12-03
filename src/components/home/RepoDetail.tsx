import {
  ArrowRight,
  ArrowSquareOut,
  Circle,
  FolderOpen,
  GitFork,
  Lock,
  Star,
  X,
} from "@phosphor-icons/react";
import { CacheBadge } from "../ui/CacheBadge";
import { timeAgo } from "../../lib/utils";
import type { RepoEntry } from "../../lib/repoEntry";

function MetaRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3 py-2 text-xs">
      <dt className="shrink-0 text-muted-foreground/50">{label}</dt>
      <dd className="flex min-w-0 items-center justify-end gap-1.5 truncate text-right tabular-nums text-foreground/80">
        {children}
      </dd>
    </div>
  );
}

/**
 * What the browser already knows about one repository — the fields the list row
 * came in with. It deliberately fetches nothing: opening a repo is what spends a
 * request, and the dashboard must stay free of fan-out.
 */
export function RepoDetail({
  entry,
  onOpen,
  onClose,
}: {
  entry: RepoEntry;
  onOpen: () => void;
  onClose: () => void;
}) {
  return (
    <aside
      id="repo-detail"
      aria-label={`Details for ${entry.fullName}`}
      className="rounded-2xl border border-border bg-card p-4 lg:max-h-[calc(100vh-7rem)] lg:overflow-y-auto"
    >
      <div className="flex items-start gap-3">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-surface text-muted-foreground/60 ring-1 ring-border">
          {entry.isPrivate ? (
            <Lock weight="bold" className="w-4 h-4" />
          ) : (
            <FolderOpen weight="bold" className="w-4 h-4" />
          )}
        </span>

        <div className="min-w-0 flex-1">
          <p className="truncate font-mono text-[13px] leading-5">
            <span className="text-muted-foreground/55">{entry.owner}</span>
            <span className="text-muted-foreground/30">/</span>
            <span className="font-medium text-foreground">{entry.repo}</span>
          </p>
          <p className="mt-1 text-[10px] uppercase tracking-[0.12em] text-muted-foreground/40">
            {entry.isPrivate ? "Private" : "Public"}
            {entry.source === "cached" && " · opened in this browser"}
          </p>
        </div>

        <button
          type="button"
          onClick={onClose}
          title="Close details"
          aria-label="Close details"
          className="-mr-1 -mt-1 rounded-lg p-1 text-muted-foreground/40 transition-colors duration-300 hover:bg-secondary hover:text-foreground/80"
        >
          <X weight="bold" className="w-3.5 h-3.5" />
        </button>
      </div>

      <p className="mt-3 text-[12px] leading-relaxed text-muted-foreground/70">
        {entry.description ?? "No description on GitHub."}
      </p>

      <dl className="mt-3 divide-y divide-border/60 border-t border-border/60">
        {entry.language && (
          <MetaRow label="Language">
            <Circle weight="fill" className="w-1.5 h-1.5" />
            {entry.language}
          </MetaRow>
        )}
        {entry.stars !== null && (
          <MetaRow label="Stars">
            <Star weight="bold" className="w-3 h-3 text-muted-foreground/45" />
            {entry.stars.toLocaleString()}
          </MetaRow>
        )}
        {entry.forks !== null && (
          <MetaRow label="Forks">
            <GitFork weight="bold" className="w-3 h-3 text-muted-foreground/45" />
            {entry.forks.toLocaleString()}
          </MetaRow>
        )}
        {entry.updatedAt && <MetaRow label="Updated">{timeAgo(entry.updatedAt)}</MetaRow>}
      </dl>

      <div className="mt-4 space-y-2">
        <button
          type="button"
          onClick={onOpen}
          className="group flex w-full items-center justify-center gap-2 rounded-lg bg-brand px-3 py-2 text-xs font-medium text-white transition-colors duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] hover:bg-brand/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-foreground/40"
        >
          Open repository
          <ArrowRight
            weight="bold"
            className="w-3.5 h-3.5 transition-transform duration-300 group-hover:translate-x-0.5"
          />
        </button>

        <a
          href={entry.htmlUrl}
          target="_blank"
          rel="noreferrer"
          className="flex w-full items-center justify-center gap-2 rounded-lg border border-border bg-muted/40 px-3 py-2 text-xs text-muted-foreground/70 transition-colors duration-300 hover:bg-secondary hover:text-foreground/85"
        >
          <ArrowSquareOut weight="bold" className="w-3.5 h-3.5" />
          Open on GitHub
        </a>
      </div>

      <CacheBadge
        fromCache={entry.cachedAt !== null}
        stale={entry.stale}
        cachedAt={entry.cachedAt}
        className="mt-3"
      />
    </aside>
  );
}
