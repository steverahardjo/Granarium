import {
  ArrowRight,
  ArrowSquareOut,
  Circle,
  FolderOpen,
  GitFork,
  Lock,
  Star,
} from "@phosphor-icons/react";
import { useMemo } from "react";
import { CacheBadge } from "../ui/CacheBadge";
import { Skeleton } from "../ui/Skeleton";
import { timeAgo } from "../../lib/utils";
import { languageColor, languageShares } from "../../lib/languageColors";
import { useRepoLanguages } from "../../lib/hooks/useRepoLanguages";
import type { RepoEntry } from "../../lib/repoEntry";

/** How many languages the card lists; the rest collapse into one line. */
const LISTED_LANGUAGES = 6;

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
 * The repo's language mix as shares of its bytes: a colour-coded bar for the
 * shape of it, and the exact percentages underneath.
 *
 * Rows from the repo index already know this; the rest fetch it on demand (see
 * `useRepoLanguages`), so the section shows a skeleton while it waits and
 * disappears entirely when the breakdown is unavailable.
 */
function LanguageBreakdown({ entry }: { entry: RepoEntry }) {
  const { languages, loading } = useRepoLanguages(entry);
  const shares = useMemo(() => (languages ? languageShares(languages) : []), [languages]);

  if (shares.length === 0) {
    if (!loading) return null;
    return (
      <div className="mt-4 space-y-2" aria-busy>
        <p className="text-[10px] uppercase tracking-[0.12em] text-muted-foreground/40">Languages</p>
        <Skeleton className="h-1.5 w-full rounded-full" />
        <Skeleton className="h-2.5 w-1/2 rounded" />
      </div>
    );
  }

  const top = shares.slice(0, LISTED_LANGUAGES);
  const rest = shares.length - top.length;

  return (
    <div className="mt-4">
      <p className="text-[10px] uppercase tracking-[0.12em] text-muted-foreground/40">Languages</p>

      <div className="mt-2 flex h-1.5 gap-px overflow-hidden rounded-full bg-muted/60">
        {top.map((share) => (
          <div
            key={share.name}
            title={`${share.name} · ${share.percent.toFixed(1)}%`}
            className="h-full transition-all duration-500 ease-[cubic-bezier(0.32,0.72,0,1)] motion-reduce:transition-none"
            style={{ width: `${share.percent}%`, backgroundColor: languageColor(share.name) }}
          />
        ))}
      </div>

      <ul className="mt-2 space-y-1">
        {top.map((share) => (
          <li key={share.name} className="flex items-center gap-2 text-[11px]">
            <span
              aria-hidden
              className="h-1.5 w-1.5 shrink-0 rounded-full"
              style={{ backgroundColor: languageColor(share.name) }}
            />
            <span className="min-w-0 flex-1 truncate text-muted-foreground/70">{share.name}</span>
            <span className="shrink-0 tabular-nums text-muted-foreground/50">
              {share.percent.toFixed(1)}%
            </span>
          </li>
        ))}
      </ul>

      {rest > 0 && <p className="mt-1.5 text-[10px] text-muted-foreground/40">+{rest} more</p>}
    </div>
  );
}

/**
 * What the browser already knows about one repository — the fields the list row
 * came in with. Opening a repo is what spends a request; the one exception is
 * the language breakdown, which arrives debounced and cached (see
 * `useRepoLanguages`), so sweeping the list still cannot fan out.
 */
export function RepoDetail({ entry, onOpen }: { entry: RepoEntry; onOpen: () => void }) {
  return (
    <aside
      id="repo-detail"
      aria-label={`Details for ${entry.fullName}`}
      className="rounded-2xl border border-border bg-card p-4"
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
          <p className="mt-1 flex flex-wrap items-center gap-x-1.5 text-[10px] uppercase tracking-[0.12em] text-muted-foreground/40">
            <span>{entry.isPrivate ? "Private" : "Public"}</span>
            {entry.source === "cached" && <span>· opened here</span>}
          </p>
        </div>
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

      <LanguageBreakdown entry={entry} />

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
