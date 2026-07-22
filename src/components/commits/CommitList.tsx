import { GitCommit, Clock, CaretRight, Spinner, MagnifyingGlass, Funnel, X } from "@phosphor-icons/react";
import { useRef, useCallback, useEffect, useState, useMemo } from "react";
import { Overlay } from "../ui/Overlay";

type Commit = {
  sha: string;
  message: string;
  author: { name?: string; email?: string; date?: string } | null;
  committer: {
    name?: string; email?: string; date?: string;
    avatar_url?: string; login?: string;
  } | null;
  stats: { additions: number; deletions: number; total: number } | null;
  html_url: string;
  parents: Array<{ sha: string; html_url?: string }>;
};

const DATE_PRESETS = [
  { label: "All time", value: null },
  { label: "Last week", days: 7 },
  { label: "Last month", days: 30 },
  { label: "Last 3 months", days: 90 },
  { label: "Last 6 months", days: 180 },
  { label: "Last year", days: 365 },
] as const;

function timeAgo(dateStr: string): string {
  const diff = Date.now() - new Date(dateStr).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days < 30) return `${days}d ago`;
  const months = Math.floor(days / 30);
  return `${months}mo ago`;
}

export function CommitCard({ commit, onClick }: { commit: Commit; onClick?: () => void }) {
  const subject = commit.message.split("\n")[0] ?? commit.message;

  const inner = (
    <>
      <span className="flex-1 min-w-0 font-medium text-foreground/80 truncate">
        {subject}
      </span>
      <span className="font-mono text-[11px] text-muted-foreground/65 shrink-0" title={commit.sha}>
        {commit.sha.slice(0, 7)}
      </span>
      {commit.committer?.login ? (
        <span className="flex items-center gap-1.5 text-muted-foreground/65 shrink-0">
          <img
            src={commit.committer.avatar_url}
            alt={commit.committer.login}
            className="w-3.5 h-3.5 rounded-full ring-1 ring-border"
          />
          {commit.committer.login}
        </span>
      ) : (
        commit.author?.name && (
          <span className="text-muted-foreground/65 shrink-0">{commit.author.name}</span>
        )
      )}
      {commit.committer?.date && (
        <span className="flex items-center gap-1 text-muted-foreground/65 shrink-0">
          <Clock weight="bold" className="w-3 h-3" />
          {timeAgo(commit.committer.date)}
        </span>
      )}
      {commit.parents.length > 1 && (
        <span className="text-muted-foreground/55 text-[11px] shrink-0">· merge</span>
      )}
      {commit.stats && (
        <span className="flex items-center gap-2 font-mono text-[11px] shrink-0">
          <span className="text-emerald-400/70 tabular-nums">+{commit.stats.additions}</span>
          <span className="text-red-400/60 tabular-nums">−{commit.stats.deletions}</span>
        </span>
      )}
    </>
  );

  if (onClick) {
    return (
      <button
        onClick={onClick}
        className="flex items-center gap-3 px-4 py-2.5 rounded-lg bg-secondary/50 hover:bg-muted hover:ring-1 hover:ring-border transition-all duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] text-xs min-w-0 w-full text-left"
      >
        {inner}
      </button>
    );
  }

  return (
    <a
      href={commit.html_url}
      target="_blank"
      rel="noreferrer"
      className="flex items-center gap-3 px-4 py-2.5 rounded-lg bg-secondary/50 hover:bg-muted hover:ring-1 hover:ring-border transition-all duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] text-xs min-w-0"
    >
      {inner}
    </a>
  );
}

export function LatestCommitBar({ owner, repo, branch, onNavigateCommit }: { owner: string; repo: string; branch?: string; onNavigateCommit?: (sha: string) => void }) {
  const [commit, setCommit] = useState<Commit | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showOverlay, setShowOverlay] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError(null);
    const b = branch ?? "main";
    fetch(
      `/api/github/${owner}/${repo}/commits?branch=${b}&page=1&per_page=1`,
      { signal: controller.signal },
    )
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json();
      })
      .then((data) => {
        if (!controller.signal.aborted && data.commits?.length) {
          setCommit(data.commits[0]);
        }
      })
      .catch((e: any) => {
        if (e.name !== "AbortError") setError(e.message);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [owner, repo, branch]);

  if (error) return null;
  if (loading) {
    return (
      <div className="rounded-lg bg-secondary/50 px-4 py-2.5 animate-pulse">
        <div className="h-3 bg-muted rounded w-1/2" />
      </div>
    );
  }
  if (!commit) return null;

  const subject = commit.message.split("\n")[0] ?? commit.message;

  return (
    <>
      <button
        onClick={() => setShowOverlay(true)}
        className="w-full flex items-center gap-3 px-4 py-2.5 rounded-lg bg-secondary/50 ring-1 ring-border text-xs min-w-0 hover:bg-muted transition-colors duration-300"
      >
        <span className="font-semibold text-muted-foreground/65 uppercase tracking-[0.08em] text-[10px] shrink-0">
          Latest
        </span>
        <span
          onClick={(e) => {
            e.stopPropagation();
            if (onNavigateCommit) onNavigateCommit(commit.sha);
          }}
          className="flex-1 min-w-0 font-medium text-foreground/80 truncate hover:text-foreground transition-colors text-left cursor-pointer"
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.stopPropagation();
              e.preventDefault();
              if (onNavigateCommit) onNavigateCommit(commit.sha);
            }
          }}
        >
          {subject}
        </span>
        <span className="font-mono text-[11px] text-muted-foreground/65 shrink-0" title={commit.sha}>
          {commit.sha.slice(0, 7)}
        </span>
        {commit.committer?.login ? (
          <span className="flex items-center gap-1.5 text-muted-foreground/65 shrink-0">
            <img
              src={commit.committer.avatar_url}
              alt={commit.committer.login}
              className="w-3.5 h-3.5 rounded-full ring-1 ring-border"
            />
            {commit.committer.login}
          </span>
        ) : (
          commit.author?.name && (
            <span className="text-muted-foreground/65 shrink-0">{commit.author.name}</span>
          )
        )}
        {commit.committer?.date && (
          <span className="text-muted-foreground/65 shrink-0">
            {timeAgo(commit.committer.date)}
          </span>
        )}
        {commit.stats && (
          <span className="flex items-center gap-2 font-mono text-[11px] shrink-0">
            <span className="text-emerald-400/70 tabular-nums">+{commit.stats.additions}</span>
            <span className="text-red-400/60 tabular-nums">−{commit.stats.deletions}</span>
          </span>
        )}
        <CaretRight weight="bold" className="w-3.5 h-3.5 text-muted-foreground/50 shrink-0" />
      </button>

      <Overlay open={showOverlay} onClose={() => setShowOverlay(false)} title="Commits" maxWidth="max-w-2xl">
        <InfiniteCommitList owner={owner} repo={repo} branch={branch} onNavigateCommit={onNavigateCommit} />
      </Overlay>
    </>
  );
}

export function InfiniteCommitList({ owner, repo, branch, onNavigateCommit }: { owner: string; repo: string; branch?: string; onNavigateCommit?: (sha: string) => void }) {
  const [commits, setCommits] = useState<Commit[]>([]);
  const [page, setPage] = useState(1);
  const [hasNext, setHasNext] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [authorFilter, setAuthorFilter] = useState("");
  const [authorInput, setAuthorInput] = useState("");
  const [dateDays, setDateDays] = useState<number | null>(null);
  const [showFilters, setShowFilters] = useState(false);
  const observerRef = useRef<HTMLDivElement | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const sinceParam = useMemo(() => {
    if (dateDays == null) return undefined;
    const d = new Date();
    d.setDate(d.getDate() - dateDays);
    return d.toISOString();
  }, [dateDays]);

  const fetchCommits = useCallback(async (pageNum: number, author: string, since?: string) => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setLoading(true);
    setError(null);
    try {
      const b = branch ?? "main";
      const params = new URLSearchParams({ branch: b, page: String(pageNum), per_page: "20" });
      if (author) params.set("author", author);
      if (since) params.set("since", since);
      const res = await fetch(
        `/api/github/${owner}/${repo}/commits?${params}`,
        { signal: controller.signal },
      );
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      if (controller.signal.aborted) return;
      setCommits((prev) => (pageNum === 1 ? data.commits : [...prev, ...data.commits]));
      setHasNext(data.hasNext);
      setPage(pageNum);
    } catch (e: any) {
      if (e.name !== "AbortError") setError(e.message);
    } finally {
      setLoading(false);
    }
  }, [owner, repo, branch]);

  const applyFilters = useCallback(() => {
    setAuthorFilter(authorInput);
    setCommits([]);
    setPage(1);
    setHasNext(true);
  }, [authorInput]);

  const clearFilters = useCallback(() => {
    setAuthorInput("");
    setAuthorFilter("");
    setDateDays(null);
    setCommits([]);
    setPage(1);
    setHasNext(true);
  }, []);

  const handleAuthorKeyDown = useCallback((e: React.KeyboardEvent) => {
    if (e.key === "Enter") {
      e.preventDefault();
      applyFilters();
    }
  }, [applyFilters]);

  useEffect(() => {
    setCommits([]);
    setPage(1);
    setHasNext(true);
    fetchCommits(1, authorFilter, sinceParam);
    return () => abortRef.current?.abort();
  }, [authorFilter, sinceParam, fetchCommits]);

  const handleDateChange = useCallback((days: number | null) => {
    setDateDays(days);
    setCommits([]);
    setPage(1);
    setHasNext(true);
  }, []);

  useEffect(() => {
    const sentinel = observerRef.current;
    const root = scrollRef.current;
    if (!sentinel || !root) return;
    const obs = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting && hasNext && !loading) {
          fetchCommits(page + 1, authorFilter, sinceParam);
        }
      },
      { root, rootMargin: "100px" },
    );
    obs.observe(sentinel);
    return () => obs.disconnect();
  }, [hasNext, loading, page, fetchCommits, authorFilter, sinceParam]);

  const hasActiveFilters = authorFilter || dateDays != null;

  return (
    <div ref={scrollRef} className="max-h-[60vh] overflow-y-auto">
      <div className="flex items-center gap-2 mb-3 px-1 sticky top-0 bg-card pb-2 pt-1 z-10">
        <GitCommit weight="bold" className="w-4 h-4 text-muted-foreground/65" />
        <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-[0.1em]">Commits</h2>
        <span className="text-xs text-muted-foreground/65 font-mono ml-auto">
          {commits.length} loaded
        </span>
      </div>

      <div className="px-1 mb-2 space-y-2">
        <button
          onClick={() => setShowFilters(!showFilters)}
          className={`flex items-center gap-1.5 text-[11px] transition-colors ${
            hasActiveFilters ? "text-accent-foreground" : "text-muted-foreground/50 hover:text-muted-foreground/70"
          }`}
        >
          <Funnel weight="bold" className="w-3 h-3" />
          <span className="uppercase tracking-[0.08em] font-medium">
            Filters
            {hasActiveFilters && " · active"}
          </span>
          <CaretRight
            weight="bold"
            className={`w-2.5 h-2.5 transition-transform ${showFilters ? "rotate-90" : ""}`}
          />
        </button>

        {showFilters && (
          <div className="space-y-2 p-2 rounded-lg bg-secondary/30 ring-1 ring-border/40">
            <div className="flex items-center gap-2">
              <div className="flex-1 relative">
                <MagnifyingGlass weight="bold" className="absolute left-2 top-1/2 -translate-y-1/2 w-3 h-3 text-muted-foreground/50" />
                <input
                  type="text"
                  value={authorInput}
                  onChange={(e) => setAuthorInput(e.target.value)}
                  onKeyDown={handleAuthorKeyDown}
                  placeholder="Author name or username…"
                  className="w-full bg-secondary border border-border rounded-md pl-7 pr-3 py-1.5 text-[11px] text-foreground/85 placeholder:text-muted-foreground/40 focus:outline-none focus:border-input transition-colors font-mono"
                />
              </div>
              <button
                onClick={applyFilters}
                className="text-[10px] px-2.5 py-1.5 rounded-md bg-accent/20 text-accent-foreground hover:bg-accent/30 transition-colors shrink-0 font-medium"
              >
                Apply
              </button>
            </div>

            <div className="flex items-center gap-1.5 flex-wrap">
              {DATE_PRESETS.map((p) => {
                const active = (p.days ?? null) === dateDays ||
                  (p.value === null && dateDays === null);
                return (
                  <button
                    key={p.label}
                    onClick={() => handleDateChange("days" in p ? p.days : null)}
                    className={`text-[10px] px-2 py-0.5 rounded-full border transition-colors ${
                      active
                        ? "bg-accent/20 text-accent-foreground border-accent/30"
                        : "border-border/50 text-muted-foreground/60 hover:text-muted-foreground hover:border-border"
                    }`}
                  >
                    {p.label}
                  </button>
                );
              })}
            </div>

            {hasActiveFilters && (
              <button
                onClick={clearFilters}
                className="flex items-center gap-1 text-[10px] text-muted-foreground/50 hover:text-muted-foreground transition-colors"
              >
                <X weight="bold" className="w-2.5 h-2.5" />
                Clear all filters
              </button>
            )}
          </div>
        )}
      </div>

      {error && (
        <div className="text-red-400/70 text-sm p-4 rounded-xl bg-red-400/[0.03] border border-red-400/10">
          {error}
        </div>
      )}

      <div className="space-y-1">
        {commits.map((c) => (
          <CommitCard
            key={c.sha}
            commit={c}
            onClick={onNavigateCommit ? () => onNavigateCommit(c.sha) : undefined}
          />
        ))}
      </div>

      {loading && (
        <div className="mt-3 flex items-center justify-center gap-2 py-3">
          <Spinner weight="bold" className="w-3.5 h-3.5 animate-spin text-muted-foreground/50" />
          <span className="text-[11px] text-muted-foreground/50 font-mono animate-pulse">
            Loading commits…
          </span>
        </div>
      )}

      <div ref={observerRef} className="h-1" />
    </div>
  );
}
