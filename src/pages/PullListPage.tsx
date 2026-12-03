import { useState, useEffect, useCallback, useRef } from "react";
import { cachedFetch } from "../lib/cachedFetch";
import {
  GitPullRequest,
  ChatCircleText,
  GitMerge,
  GitFork,
  X,
} from "@phosphor-icons/react";
import { AppShell } from "../components/layout/AppShell";
import { RepoTabs } from "../components/layout/RepoTabs";
import { RepoHeader } from "../components/repo/RepoHeader";
import type { RepoMeta } from "../components/repo/RepoHeader";
import { ErrorBoundary, ApiErrorPage } from "../components/ui/ErrorPage";
import { InlineError } from "../components/ui/InlineError";
import { errorSummary } from "../lib/apiError";
import { timeAgo } from "../lib/utils";
import { labelChipStyle } from "../lib/labelStyle";

interface PRItem {
  number: number;
  title: string;
  body: string;
  state: string;
  draft: boolean;
  merged: boolean;
  comments: number;
  review_comments: number;
  additions: number;
  deletions: number;
  changed_files: number;
  created_at: string;
  updated_at: string;
  user: { login: string; avatar_url: string } | null;
  labels: { name: string; color: string }[];
  html_url: string;
}

interface CommentItem {
  id: number;
  body: string;
  created_at: string;
  updated_at: string;
  user: { login: string; avatar_url: string } | null;
  reactions: Record<string, number>;
}

type StateTab = "open" | "closed" | "all";

const PER_PAGE = 50;
const COMMENTS_PER_PAGE = 30;

function CommentsPanel({
  owner,
  repo,
  prNumber,
  onClose,
}: {
  owner: string;
  repo: string;
  prNumber: number;
  onClose: () => void;
}) {
  const [comments, setComments] = useState<CommentItem[]>([]);
  const [page, setPage] = useState(1);
  const [hasNext, setHasNext] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [closing, setClosing] = useState(false);
  const observerRef = useRef<HTMLDivElement | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const handleClose = useCallback(() => {
    setClosing(true);
    setTimeout(() => {
      setClosing(false);
      onClose();
    }, 200);
  }, [onClose]);

  const fetchComments = useCallback(async (pageNum: number) => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({
        page: String(pageNum),
        per_page: String(COMMENTS_PER_PAGE),
      });
      const { data } = await cachedFetch<{ comments: CommentItem[]; hasNext: boolean }>(
        `/api/github/${owner}/${repo}/issues/${prNumber}/comments?${params}`,
        "issues",
        { signal: controller.signal },
      );
      if (controller.signal.aborted) return;
      setComments((prev) => (pageNum === 1 ? data.comments : [...prev, ...data.comments]));
      setHasNext(data.hasNext);
      setPage(pageNum);
    } catch (e: any) {
      if (e.name !== "AbortError") setError(e.message);
    } finally {
      setLoading(false);
    }
  }, [owner, repo, prNumber]);

  useEffect(() => {
    fetchComments(1);
    return () => abortRef.current?.abort();
  }, [fetchComments]);

  useEffect(() => {
    const sentinel = observerRef.current;
    const root = scrollRef.current;
    if (!sentinel || !root) return;
    const obs = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting && hasNext && !loading) {
          fetchComments(page + 1);
        }
      },
      { root, rootMargin: "200px" },
    );
    obs.observe(sentinel);
    return () => obs.disconnect();
  }, [hasNext, loading, page, fetchComments]);

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === "Escape") handleClose();
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [handleClose]);

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end"
      onClick={(e) => { if (e.target === e.currentTarget) handleClose(); }}
    >
      <div className={`absolute inset-0 bg-black/60 backdrop-blur-sm ${closing ? "animate-fade-out" : "animate-fade-in"}`} />
      <div
        className={`relative w-[480px] h-full bg-background border-l border-border flex flex-col ${closing ? "animate-slide-out-up" : "animate-fade-up"}`}
        style={{ animationDuration: "0.25s" }}
      >
        <div className="flex items-center justify-between px-4 py-3 border-b border-border shrink-0">
          <div>
            <h3 className="text-sm font-semibold text-foreground">
              #{prNumber} comments
            </h3>
            <span className="text-[10px] text-muted-foreground/60">
              {owner}/{repo}
            </span>
          </div>
          <button
            onClick={handleClose}
            className="p-1.5 rounded-lg text-muted-foreground/60 hover:text-muted-foreground hover:bg-muted transition-colors"
          >
            <X weight="bold" className="w-4 h-4" />
          </button>
        </div>

        <div ref={scrollRef} className="flex-1 overflow-y-auto">
          {comments.length === 0 && !loading && (
            <div className="p-8 text-center text-muted-foreground/50 text-sm">
              No conversation comments on this pull request
            </div>
          )}

          {error && <InlineError message={errorSummary(error)} className="m-4 p-3 text-xs" />}

          <div className="py-2">
            {comments.map((c) => (
              <div key={c.id} className="px-4 py-3 border-b border-border/40">
                <div className="flex items-center gap-2 mb-2">
                  {c.user && (
                    <img
                      src={c.user.avatar_url}
                      alt={c.user.login}
                      className="w-5 h-5 rounded-full"
                    />
                  )}
                  <span className="text-xs font-semibold text-foreground/80">
                    {c.user?.login ?? "unknown"}
                  </span>
                  <span className="text-[10px] text-muted-foreground/50">
                    {timeAgo(c.created_at)}
                  </span>
                </div>
                <div
                  className="text-[11px] text-muted-foreground/80 leading-relaxed whitespace-pre-wrap break-words"
                  dangerouslySetInnerHTML={{ __html: simpleMarkdown(c.body) }}
                />
              </div>
            ))}
          </div>

          {loading && (
            <div className="px-4 py-3 space-y-2 animate-pulse">
              {Array.from({ length: 3 }).map((_, i) => (
                <div key={i} className="flex gap-2">
                  <div className="w-5 h-5 rounded-full bg-secondary shrink-0" />
                  <div className="flex-1 space-y-1.5">
                    <div className="h-3 bg-secondary rounded w-24" />
                    <div className="h-2 bg-secondary rounded w-full" />
                    <div className="h-2 bg-secondary rounded w-3/4" />
                  </div>
                </div>
              ))}
            </div>
          )}

          <div ref={observerRef} className="h-1" />
        </div>
      </div>
    </div>
  );
}

function simpleMarkdown(text: string): string {
  if (!text) return "";
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/`([^`]+)`/g, "<code class='font-mono text-[10px] bg-muted/50 px-1 rounded'>$1</code>")
    .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
    .replace(/\*([^*]+)\*/g, "<em>$1</em>")
    .replace(/\n/g, "<br/>");
}

function StateTabButton({
  active,
  label,
  count,
  onClick,
}: {
  active: boolean;
  label: string;
  count?: number;
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors duration-300 ${
        active
          ? "bg-accent text-accent-foreground ring-1 ring-accent-foreground/10"
          : "text-muted-foreground/70 hover:text-muted-foreground hover:bg-muted"
      }`}
    >
      {label}
      {count !== undefined && (
        <span className="ml-1.5 text-[10px] opacity-60 tabular-nums">{count}</span>
      )}
    </button>
  );
}

function PRStateMarker({ pr }: { pr: PRItem }) {
  if (pr.draft) return <GitPullRequest weight="bold" className="w-3.5 h-3.5 text-muted-foreground/50" />;
  if (pr.merged) return <GitMerge weight="bold" className="w-3.5 h-3.5 text-purple-400/80" />;
  if (pr.state === "open") return <GitPullRequest weight="bold" className="w-3.5 h-3.5 text-emerald-400/80" />;
  return <GitFork weight="bold" className="w-3.5 h-3.5 text-red-400/70" />;
}

function prStateLabel(pr: PRItem) {
  if (pr.draft) return "draft";
  if (pr.merged) return "merged";
  return pr.state;
}

/** One pull-request table row, mirroring the issues table. */
function PRRow({
  pr,
  theme,
  onNavigate,
  onOpenComments,
}: {
  pr: PRItem;
  theme: "dark" | "light";
  onNavigate: () => void;
  onOpenComments: () => void;
}) {
  const stateTone = pr.draft
    ? "text-muted-foreground/50"
    : pr.merged
      ? "text-purple-400/70"
      : pr.state === "open"
        ? "text-emerald-400/70"
        : "text-red-400/60";

  return (
    <tr
      onClick={onNavigate}
      className="group cursor-pointer border-b border-border/40 last:border-b-0 odd:bg-secondary/25 hover:bg-secondary/45 transition-colors duration-200"
    >
      <td className="py-2.5 pl-3 pr-2 align-top">
        <div className="flex items-start gap-2.5">
          <span className="pt-[3px] shrink-0">
            <PRStateMarker pr={pr} />
          </span>

          <div className="min-w-0">
            <span className="block truncate text-[13px] font-medium text-foreground/85 group-hover:text-foreground transition-colors">
              {pr.title}
            </span>

            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 mt-1 text-[10px] text-muted-foreground/55">
              <span className="font-mono tabular-nums">#{pr.number}</span>
              <span className={stateTone}>{prStateLabel(pr)}</span>
              {/* The list endpoint does not carry diff stats, so only show them
                  when a payload actually has them. */}
              {pr.changed_files > 0 && (
                <>
                  <span className="font-mono tabular-nums" title="Diff size">
                    <span className="text-emerald-400/70">+{pr.additions}</span>{" "}
                    <span className="text-red-400/60">−{pr.deletions}</span>
                  </span>
                  <span>{pr.changed_files} files</span>
                </>
              )}
              {pr.labels.slice(0, 3).map((l) => (
                <span
                  key={l.name}
                  className="px-1.5 py-[1px] rounded-full text-[9px] font-medium border"
                  style={labelChipStyle(l.color, theme)}
                >
                  {l.name}
                </span>
              ))}
              {pr.labels.length > 3 && (
                <span className="text-[9px] text-muted-foreground/35">
                  +{pr.labels.length - 3}
                </span>
              )}
            </div>
          </div>
        </div>
      </td>

      <td className="py-2.5 px-2 align-middle whitespace-nowrap">
        <div className="flex items-center gap-2">
          {pr.user ? (
            <img
              src={pr.user.avatar_url}
              alt={pr.user.login}
              title={`Opened by ${pr.user.login}`}
              className="w-5 h-5 rounded-full ring-1 ring-border"
            />
          ) : (
            <span className="w-5 h-5 rounded-full bg-secondary" />
          )}
          <span className="hidden lg:inline max-w-[110px] truncate text-[11px] text-muted-foreground/70">
            {pr.user?.login ?? "ghost"}
          </span>
        </div>
      </td>

      <td className="hidden md:table-cell py-2.5 px-2 align-middle whitespace-nowrap text-[11px] text-muted-foreground/55">
        <span title={new Date(pr.created_at).toLocaleString()}>{timeAgo(pr.created_at)}</span>
      </td>

      <td className="py-2.5 pl-2 pr-3 align-middle text-right whitespace-nowrap">
        <button
          onClick={(e) => {
            e.stopPropagation();
            onOpenComments();
          }}
          title={
            pr.review_comments > 0
              ? `${pr.comments} conversation comments · ${pr.review_comments} review comments`
              : `${pr.comments} comments`
          }
          className={`inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] tabular-nums transition-colors ${
            pr.comments > 0
              ? "text-muted-foreground/65 hover:text-foreground hover:bg-secondary/60"
              : "text-muted-foreground/30 hover:text-muted-foreground/70 hover:bg-secondary/60"
          }`}
        >
          <ChatCircleText weight="bold" className="w-3.5 h-3.5" />
          {pr.comments}
          {pr.review_comments > 0 && (
            <span className="text-[9px] text-amber-400/60">·{pr.review_comments}</span>
          )}
        </button>
      </td>
    </tr>
  );
}

export function PullListPage({
  owner,
  repo,
  input,
  onInputChange,
  onSearch,
  onNavigateUrl,
  onBack,
  theme,
  onToggleTheme,
  authUser,
  onLogout,
  onOpenCommands,
  onGoHome,
  repoMeta,
  metaFromCache,
  metaStale,
  metaCachedAt,
  metaRefetch,
  metaLoading,
}: {
  owner: string;
  repo: string;
  input: string;
  onInputChange: (value: string) => void;
  onSearch: (e: React.FormEvent) => void;
  onNavigateUrl: (url: string) => void;
  onBack: () => void;
  theme: "dark" | "light";
  onToggleTheme: () => void;
  authUser: { login: string; avatar_url: string } | null;
  onLogout: () => void;
  onOpenCommands: () => void;
  onGoHome: () => void;
  repoMeta?: RepoMeta | null;
  metaFromCache?: boolean;
  metaStale?: boolean;
  metaCachedAt?: number | null;
  metaRefetch?: () => void;
  metaLoading?: boolean;
}) {
  const [tab, setTab] = useState<StateTab>("open");
  const [prs, setPrs] = useState<PRItem[]>([]);
  const [page, setPage] = useState(1);
  const [hasNext, setHasNext] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activeComments, setActiveComments] = useState<number | null>(null);
  const observerRef = useRef<HTMLDivElement | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const tabRef = useRef(tab);
  tabRef.current = tab;

  const fetchPRs = useCallback(async (pageNum: number, state: StateTab) => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({
        state,
        page: String(pageNum),
        per_page: String(PER_PAGE),
      });
      const { data } = await cachedFetch<{ pulls: PRItem[]; hasNext: boolean }>(
        `/api/github/${owner}/${repo}/pulls?${params}`,
        "pulls",
        { signal: controller.signal },
      );
      if (controller.signal.aborted) return;
      if (tabRef.current !== state) return;
      setPrs((prev) => (pageNum === 1 ? data.pulls : [...prev, ...data.pulls]));
      setHasNext(data.hasNext);
      setPage(pageNum);
    } catch (e: any) {
      if (e.name !== "AbortError") setError(e.message);
    } finally {
      if (!controller.signal.aborted) setLoading(false);
    }
  }, [owner, repo]);

  useEffect(() => {
    setPrs([]);
    setPage(1);
    setHasNext(true);
    setError(null);
    fetchPRs(1, tab);
  }, [tab, fetchPRs]);

  useEffect(() => {
    const sentinel = observerRef.current;
    const root = scrollRef.current;
    if (!sentinel || !root) return;
    const obs = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting && hasNext && !loading) {
          fetchPRs(page + 1, tab);
        }
      },
      { root, rootMargin: "200px" },
    );
    obs.observe(sentinel);
    return () => obs.disconnect();
  }, [hasNext, loading, page, tab, fetchPRs]);

  const handleNavigatePR = useCallback(
    (number: number) => {
      onNavigateUrl(`${owner}/${repo}/pull/${number}`);
    },
    [owner, repo, onNavigateUrl],
  );

  const ghUrl = `https://github.com/${owner}/${repo}`;

  return (
    <ErrorBoundary>
      <div className="min-h-screen bg-background">
        <div className="fluid-mesh-bg" />

        <AppShell
          input={input}
          onInputChange={onInputChange}
          onSearch={onSearch}
          theme={theme}
          onToggleTheme={onToggleTheme}
          ghUrl={ghUrl}
          authUser={authUser}
          onLogout={onLogout}
          onOpenCommands={onOpenCommands}
          onHome={onGoHome}
        >
          <RepoTabs
            owner={owner}
            repo={repo}
            active="pulls"
            onNavigateUrl={onNavigateUrl}
            onGoHome={onGoHome}
          />
        </AppShell>

        <main className="relative z-10 w-full px-4 sm:px-6 py-6">
          {repoMeta && (
            <div className="mb-5 animate-fade-up">
              <RepoHeader
                variant="compact"
                meta={repoMeta}
                onRefresh={metaRefetch}
                refreshing={metaLoading}
                fromCache={metaFromCache}
                stale={metaStale}
                cachedAt={metaCachedAt}
                onNavigate={onBack}
              />
            </div>
          )}

          <div className="flex items-center gap-4 mb-6">
            <h1 className="text-lg font-semibold text-foreground/80">Pull Requests</h1>
          </div>

          <div className="flex items-center gap-1.5 mb-5">
            <StateTabButton active={tab === "open"} label="Open" onClick={() => setTab("open")} />
            <StateTabButton active={tab === "closed"} label="Closed" onClick={() => setTab("closed")} />
            <StateTabButton active={tab === "all"} label="All" onClick={() => setTab("all")} />
          </div>

          {error && prs.length === 0 ? (
            <ApiErrorPage error={error} onRetry={() => fetchPRs(1, tab)} />
          ) : (
            <>
              {error && <InlineError message={error} className="mb-4" />}

              <div
                ref={scrollRef}
                className="max-h-[calc(100vh-220px)] overflow-y-auto pr-1"
              >
                <div className="rounded-xl bg-card ring-1 ring-border overflow-hidden">
                  <table className="w-full table-fixed border-collapse text-left">
                    <thead>
                      <tr className="border-b border-border bg-secondary/40">
                        <th
                          scope="col"
                          className="py-2 pl-3 pr-2 text-[10px] font-semibold uppercase tracking-[0.12em] text-muted-foreground/45"
                        >
                          Pull request
                        </th>
                        <th
                          scope="col"
                          className="w-[44px] lg:w-[168px] py-2 px-2 text-[10px] font-semibold uppercase tracking-[0.12em] text-muted-foreground/45 whitespace-nowrap"
                        >
                          <span className="lg:hidden">By</span>
                          <span className="hidden lg:inline">Opened by</span>
                        </th>
                        <th
                          scope="col"
                          className="hidden md:table-cell w-[74px] md:w-[92px] py-2 px-2 text-[10px] font-semibold uppercase tracking-[0.12em] text-muted-foreground/45 whitespace-nowrap"
                        >
                          Opened
                        </th>
                        <th
                          scope="col"
                          className="w-[52px] md:w-[92px] py-2 pl-2 pr-3 text-right text-[10px] font-semibold uppercase tracking-[0.12em] text-muted-foreground/45 whitespace-nowrap"
                        >
                          <span className="sr-only">Comments</span>
                          <ChatCircleText
                            weight="bold"
                            aria-hidden
                            className="ml-auto w-3 h-3 text-muted-foreground/45 sm:hidden"
                          />
                          <span className="hidden sm:inline">Comments</span>
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {prs.map((pr) => (
                        <PRRow
                          key={pr.number}
                          pr={pr}
                          theme={theme}
                          onNavigate={() => handleNavigatePR(pr.number)}
                          onOpenComments={() => setActiveComments(pr.number)}
                        />
                      ))}
                    </tbody>
                  </table>

                  {prs.length === 0 && !loading && !error && (
                    <div className="py-16 text-center border-t border-border/40">
                      <GitPullRequest weight="bold" className="w-8 h-8 text-muted-foreground/20 mx-auto mb-3" />
                      <p className="text-muted-foreground/50 text-sm">
                        No {tab !== "all" ? tab : ""} pull requests found
                      </p>
                    </div>
                  )}

                  {loading && !error && (
                    <div className="animate-pulse">
                      {Array.from({ length: 4 }).map((_, i) => (
                        <div
                          key={i}
                          className="flex items-center gap-3 border-b border-border/40 last:border-b-0 odd:bg-secondary/25 px-3 py-3"
                        >
                          <div className="h-3 w-3 shrink-0 rounded-full bg-secondary" />
                          <div className="h-3 flex-1 max-w-[50%] rounded bg-secondary" />
                          <div className="ml-auto h-3 w-[90px] rounded bg-secondary hidden sm:block" />
                          <div className="h-3 w-8 rounded bg-secondary" />
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div ref={observerRef} className="h-1" />
              </div>
            </>
          )}
        </main>

        {activeComments !== null && (
          <CommentsPanel
            owner={owner}
            repo={repo}
            prNumber={activeComments}
            onClose={() => setActiveComments(null)}
          />
        )}
      </div>
    </ErrorBoundary>
  );
}
