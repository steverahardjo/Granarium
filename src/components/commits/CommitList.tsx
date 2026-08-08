import { GitCommit, Clock, CaretRight, MagnifyingGlass, Funnel, X, CalendarDots } from "@phosphor-icons/react";
import { useRef, useCallback, useEffect, useState, useMemo } from "react";
import { Overlay } from "../ui/Overlay";
import { cachedFetch } from "../../lib/cachedFetch";
import {
  Calendar,
  CalendarCell,
  CalendarGrid,
  CalendarGridBody,
  CalendarGridHeader,
  CalendarHeaderCell,
  DateInput,
  DatePicker,
  DateSegment,
  Group,
  Heading,
  Label,
  Popover,
  type DateValue,
  type CalendarDate,
} from "react-aria-components";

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
  const committer = commit.committer?.login ?? commit.author?.name ?? "";
  const dateStr = commit.committer?.date ?? commit.author?.date;
  const fullDate = dateStr ? new Date(dateStr).toLocaleString("en-US", {
    month: "short", day: "numeric", year: "numeric",
    hour: "numeric", minute: "2-digit",
  }) : "";

  const tooltip = [
    committer && committer,
    fullDate && fullDate,
    commit.message.split("\n").slice(0, 3).join("\n"),
  ].filter(Boolean).join(" · ");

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
        title={tooltip}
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
    cachedFetch<{ commits: Commit[] }>(
      `/api/github/${owner}/${repo}/commits?branch=${b}&page=1&per_page=1`,
      "commits",
      { signal: controller.signal },
    )
      .then(({ data }) => {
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
  const [searchInput, setSearchInput] = useState("");
  const [messageFilter, setMessageFilter] = useState("");
  const [authorFilter, setAuthorFilter] = useState("");
  const [sinceDate, setSinceDate] = useState<DateValue | null>(null);
  const [showFilters, setShowFilters] = useState(false);
  const observerRef = useRef<HTMLDivElement | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const sinceParam = useMemo(() => {
    if (!sinceDate) return undefined;
    return sinceDate.toDate("UTC").toISOString();
  }, [sinceDate]);

  const parseSearch = useCallback((input: string) => {
    const trimmed = input.trim();
    if (trimmed.startsWith("@")) {
      return { author: trimmed.slice(1), message: "" };
    }
    return { author: "", message: trimmed };
  }, []);

  const fetchCommits = useCallback(async (pageNum: number, author: string, message: string, since?: string) => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setLoading(true);
    setError(null);
    try {
      const b = branch ?? "main";
      const params = new URLSearchParams({ page: String(pageNum), per_page: "50" });
      const isSearch = message.length > 0;
      const category = isSearch ? "commits" : "commits";

      if (isSearch) {
        params.set("q", message);
      } else {
        params.set("branch", b);
        if (author) params.set("author", author);
        if (since) params.set("since", since);
      }

      const { data } = await cachedFetch<{ commits: Commit[]; hasNext: boolean }>(
        `/api/github/${owner}/${repo}/commits?${params}`,
        category,
        { signal: controller.signal },
      );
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

  const applySearch = useCallback(() => {
    const { author, message } = parseSearch(searchInput);
    setAuthorFilter(author);
    setMessageFilter(message);
    setCommits([]);
    setPage(1);
    setHasNext(true);
  }, [searchInput, parseSearch]);

  const clearFilters = useCallback(() => {
    setSearchInput("");
    setAuthorFilter("");
    setMessageFilter("");
    setSinceDate(null);
    setCommits([]);
    setPage(1);
    setHasNext(true);
  }, []);

  const handleSearchKeyDown = useCallback((e: React.KeyboardEvent) => {
    if (e.key === "Enter") {
      e.preventDefault();
      applySearch();
    }
  }, [applySearch]);

  useEffect(() => {
    setCommits([]);
    setPage(1);
    setHasNext(true);
    fetchCommits(1, authorFilter, messageFilter, sinceParam);
    return () => abortRef.current?.abort();
  }, [authorFilter, messageFilter, sinceParam, fetchCommits]);

  useEffect(() => {
    const sentinel = observerRef.current;
    const root = scrollRef.current;
    if (!sentinel || !root) return;
    const obs = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting && hasNext && !loading) {
          fetchCommits(page + 1, authorFilter, messageFilter, sinceParam);
        }
      },
      { root, rootMargin: "100px" },
    );
    obs.observe(sentinel);
    return () => obs.disconnect();
  }, [hasNext, loading, page, fetchCommits, authorFilter, messageFilter, sinceParam]);

  const hasActiveFilters = authorFilter || messageFilter || sinceDate != null;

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
                <MagnifyingGlass weight="bold" className="absolute left-2 top-1/2 -translate-y-1/2 w-3 h-3 text-muted-foreground/50 z-10" />
                <input
                  type="text"
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                  onKeyDown={handleSearchKeyDown}
                  placeholder="Search messages, or @username for author…"
                  className="w-full bg-secondary border border-border rounded-md pl-7 pr-3 py-1.5 text-[11px] text-foreground/85 placeholder:text-muted-foreground/40 focus:outline-none focus:border-input transition-colors font-mono"
                />
              </div>
              <button
                onClick={applySearch}
                className="text-[10px] px-2.5 py-1.5 rounded-md bg-accent/20 text-accent-foreground hover:bg-accent/30 transition-colors shrink-0 font-medium"
              >
                Apply
              </button>
            </div>

            <DatePicker
              value={sinceDate}
              onChange={(v) => setSinceDate(v)}
              granularity="day"
            >
              <Label className="text-[10px] text-muted-foreground/60 uppercase tracking-[0.08em] font-medium">
                Since date
              </Label>
              <Group className="flex items-center gap-2 rounded-md bg-secondary border border-border px-2.5 py-1.5 text-[11px] text-foreground/85 focus-within:border-input transition-colors font-mono cursor-pointer">
                <CalendarDots weight="bold" className="w-3.5 h-3.5 text-muted-foreground/50 shrink-0" />
                <DateInput className="flex gap-0.5">
                  {(segment) => (
                    <DateSegment
                      segment={segment}
                      className="data-[placeholder]:text-muted-foreground/40 tabular-nums focus:outline-none focus:text-accent-foreground rounded-sm focus:bg-accent/10"
                    />
                  )}
                </DateInput>
                {sinceDate && (
                  <button
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      e.preventDefault();
                      setSinceDate(null);
                    }}
                    className="ml-auto shrink-0 text-muted-foreground/40 hover:text-muted-foreground"
                  >
                    <X weight="bold" className="w-3 h-3" />
                  </button>
                )}
              </Group>
              <Popover
                UNSTABLE_portalContainer={document.body}
                className="mt-1 z-[9999] rounded-lg bg-card ring-1 ring-border shadow-xl p-3 animate-in fade-in slide-in-from-top-2 duration-200"
                placement="bottom start"
                offset={4}
              >
                <Calendar
                  className="text-xs"
                  visibleDuration={{ months: 1 }}
                >
                  <header className="flex items-center justify-between mb-2">
                    <button
                      slot="previous"
                      className="text-muted-foreground/50 hover:text-muted-foreground p-1"
                    >
                      <CaretRight weight="bold" className="w-3 h-3 rotate-180" />
                    </button>
                    <Heading className="text-[11px] font-semibold text-foreground/80 tabular-nums" />
                    <button
                      slot="next"
                      className="text-muted-foreground/50 hover:text-muted-foreground p-1"
                    >
                      <CaretRight weight="bold" className="w-3 h-3" />
                    </button>
                  </header>
                  <CalendarGrid className="w-full border-collapse" weekdayStyle="short">
                    <CalendarGridHeader>
                      {(day) => (
                        <CalendarHeaderCell className="text-[10px] font-medium text-muted-foreground/50 uppercase pb-1 px-0.5">
                          {day}
                        </CalendarHeaderCell>
                      )}
                    </CalendarGridHeader>
                    <CalendarGridBody>
                      {(date) => (
                        <CalendarCell
                          date={date}
                          className="relative w-7 h-7 flex items-center justify-center text-[11px] tabular-nums rounded cursor-pointer text-foreground/70 hover:bg-accent/20 data-[outside-month]:text-muted-foreground/25 data-[selected]:bg-accent/30 data-[selected]:text-accent-foreground data-[disabled]:text-muted-foreground/15 data-[today]:ring-1 data-[today]:ring-border/50 transition-colors"
                        />
                      )}
                    </CalendarGridBody>
                  </CalendarGrid>
                </Calendar>
              </Popover>
            </DatePicker>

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
        <div className="mt-3 space-y-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <div
              key={i}
              className="flex items-start gap-3 p-3 rounded-xl border border-border/30 bg-card/30 animate-pulse"
            >
              <div className="w-5 h-5 rounded-full bg-secondary/50 shrink-0 mt-0.5" />
              <div className="flex-1 min-w-0 space-y-2">
                <div className="h-3 bg-secondary/50 rounded w-2/3" />
                <div className="h-2.5 bg-secondary/40 rounded w-1/3" />
              </div>
              <div className="h-2.5 bg-secondary/40 rounded w-12 shrink-0" />
            </div>
          ))}
        </div>
      )}

      <div ref={observerRef} className="h-1" />
    </div>
  );
}
