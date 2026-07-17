import { GitCommit, Clock } from "@phosphor-icons/react";
import { useRef, useCallback, useEffect, useState } from "react";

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

export function CommitCard({ commit }: { commit: Commit }) {
  const subject = commit.message.split("\n")[0] ?? commit.message;

  return (
    <a
      href={commit.html_url}
      target="_blank"
      rel="noreferrer"
      className="block group"
    >
      <div className="rounded-xl bg-secondary ring-1 ring-border hover:bg-muted hover:ring-input transition-all duration-500 ease-[cubic-bezier(0.32,0.72,0,1)] p-[1px]">
        <div className="rounded-[calc(1rem-1px)] bg-card p-4">
          <div className="flex items-start justify-between gap-4">
            <div className="flex-1 min-w-0">
              <p className="text-sm text-foreground/85 font-medium leading-snug truncate mb-2">
                {subject}
              </p>
              <div className="flex items-center gap-3 text-xs text-muted-foreground/75 flex-wrap">
                <span className="font-mono text-[11px] text-muted-foreground/45 truncate max-w-[120px]" title={commit.sha}>
                  {commit.sha.slice(0, 7)}
                </span>
                {commit.committer?.login ? (
                  <span className="flex items-center gap-1.5">
                    <img
                      src={commit.committer.avatar_url}
                      alt={commit.committer.login}
                      className="w-3.5 h-3.5 rounded-full ring-1 ring-border"
                    />
                    {commit.committer.login}
                  </span>
                ) : (
                  commit.author?.name && <span>{commit.author.name}</span>
                )}
                {commit.committer?.date && (
                  <span className="flex items-center gap-1">
                    <Clock weight="bold" className="w-3 h-3" />
                    {timeAgo(commit.committer.date)}
                  </span>
                )}
                {commit.parents.length > 1 && (
                  <span className="text-muted-foreground/45">· merge</span>
                )}
              </div>
            </div>
            {commit.stats && (
              <div className="flex items-center gap-3 text-xs font-mono shrink-0">
                <span className="text-emerald-400/70 tabular-nums">+{commit.stats.additions}</span>
                <span className="text-red-400/60 tabular-nums">−{commit.stats.deletions}</span>
              </div>
            )}
          </div>
        </div>
      </div>
    </a>
  );
}

export function InfiniteCommitList({ owner, repo, branch }: { owner: string; repo: string; branch?: string }) {
  const [commits, setCommits] = useState<Commit[]>([]);
  const [page, setPage] = useState(1);
  const [hasNext, setHasNext] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const observerRef = useRef<HTMLDivElement | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const fetchCommits = useCallback(async (pageNum: number) => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setLoading(true);
    setError(null);
    try {
      const b = branch ?? "main";
      const res = await fetch(
        `/api/github/${owner}/${repo}/commits?branch=${b}&page=${pageNum}&per_page=20`,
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

  useEffect(() => {
    setCommits([]);
    setPage(1);
    setHasNext(true);
    fetchCommits(1);
    return () => abortRef.current?.abort();
  }, [owner, repo, branch, fetchCommits]);

  useEffect(() => {
    const el = observerRef.current;
    if (!el) return;
    const obs = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting && hasNext && !loading) {
          fetchCommits(page + 1);
        }
      },
      { rootMargin: "200px" },
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, [hasNext, loading, page, fetchCommits]);

  return (
    <div>
      <div className="flex items-center gap-2 mb-4 px-1">
        <GitCommit weight="bold" className="w-4 h-4 text-muted-foreground/65" />
        <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-[0.1em]">Commits</h2>
        <span className="text-xs text-muted-foreground/45 font-mono ml-auto">
          {commits.length} loaded
        </span>
      </div>

      {error && (
        <div className="text-red-400/70 text-sm p-4 rounded-xl bg-red-400/[0.03] border border-red-400/10">
          {error}
        </div>
      )}

      <div className="space-y-2">
        {commits.map((c) => (
          <CommitCard key={c.sha} commit={c} />
        ))}
      </div>

      {loading && (
        <div className="space-y-2 mt-2">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="rounded-xl bg-secondary p-4 animate-pulse">
              <div className="h-4 bg-muted rounded w-3/4 mb-3" />
              <div className="h-3 bg-secondary rounded w-1/3" />
            </div>
          ))}
        </div>
      )}

      <div ref={observerRef} className="h-1" />
    </div>
  );
}
