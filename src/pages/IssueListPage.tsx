import { useState, useEffect, useCallback, useRef } from "react";
import { cachedFetch } from "../lib/cachedFetch";
import {
  ArrowsSplit,
  ChatCircleText,
  CheckCircle,
  DotOutline,
  Prohibit,
  Tag,
  TreeStructure,
} from "@phosphor-icons/react";
import { FieldChip, StatusBadge, TypeBadge } from "../components/issues/IssueMeta";
import { priorityField, stateReasonLabel } from "../lib/issueMetadata";
import type {
  IssueDependenciesSummary,
  IssueFieldValue,
  IssueStatus,
  IssueType,
  SubIssuesSummary,
} from "../lib/issueMetadata";
import { AppShell } from "../components/layout/AppShell";
import { RepoTabs } from "../components/layout/RepoTabs";
import { RepoHeader } from "../components/repo/RepoHeader";
import type { RepoMeta } from "../components/repo/RepoHeader";
import { ErrorBoundary, ApiErrorPage } from "../components/ui/ErrorPage";
import { InlineError } from "../components/ui/InlineError";
import { errorSummary } from "../lib/apiError";
import { timeAgo } from "../lib/utils";

export interface IssueItem {
  number: number;
  title: string;
  state: string;
  state_reason: string | null;
  body?: string;
  locked: boolean;
  comments: number;
  created_at: string;
  updated_at: string;
  closed_at: string | null;
  user: { login: string; avatar_url: string } | null;
  labels: { name: string; color: string }[];
  assignees: { login: string; avatar_url: string }[];
  milestone: { title: string; number: number; due_on?: string | null } | null;
  html_url: string;
  /** GitHub Issue Type — Linear's "Label/Type" row. */
  type: IssueType | null;
  /** Planning status (multi-stage) — Linear's "Status" row. */
  status: IssueStatus | null;
  sub_issues_summary: SubIssuesSummary | null;
  issue_dependencies_summary: IssueDependenciesSummary | null;
  /** Priority / Effort / dates — Linear's issue-level fields. */
  issue_field_values: IssueFieldValue[];
  parent_issue_url: string | null;
}

type StateTab = "open" | "closed" | "all";

const PER_PAGE = 50;

function StateTabButton({
  active,
  label,
  onClick,
}: {
  active: boolean;
  label: string;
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
    </button>
  );
}

export function IssueCard({
  issue,
  onNavigate,
}: {
  issue: IssueItem;
  onNavigate: () => void;
}) {
  const priority = priorityField(issue.issue_field_values);
  const otherFields = issue.issue_field_values.filter((f) => f !== priority).slice(0, 2);
  const subs = issue.sub_issues_summary;
  const deps = issue.issue_dependencies_summary;
  const reason = stateReasonLabel(issue.state_reason);

  return (
    <div className="rounded-xl bg-card ring-1 ring-border overflow-hidden transition-all duration-300 hover:ring-border/80">
      <div className="p-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex-1 min-w-0">
            <button
              onClick={onNavigate}
              className="text-sm font-semibold text-foreground/85 hover:text-accent-foreground transition-colors text-left line-clamp-2"
            >
              {issue.title}
            </button>

            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 mt-1.5 text-[10px] text-muted-foreground/60">
              <span className="font-mono tabular-nums">#{issue.number}</span>
              {issue.state === "open" ? (
                <span className="flex items-center gap-1 text-emerald-400/70">
                  <DotOutline weight="bold" className="w-3 h-3" />
                  open
                </span>
              ) : (
                <span className="flex items-center gap-1 text-purple-400/70">
                  <CheckCircle weight="bold" className="w-3 h-3" />
                  {reason ?? "closed"}
                </span>
              )}
              <span>
                {timeAgo(issue.created_at)}
                {issue.user && (
                  <> · by <span className="font-medium">{issue.user.login}</span></>
                )}
              </span>
            </div>

            {issue.labels.length > 0 && (
              <div className="flex flex-wrap gap-1 mt-2">
                {issue.labels.map((l) => (
                  <span
                    key={l.name}
                    className="px-2 py-0.5 rounded-full text-[9px] font-medium border"
                    style={{
                      color: `#${l.color}`,
                      borderColor: `#${l.color}40`,
                      background: `#${l.color}10`,
                    }}
                  >
                    {l.name}
                  </span>
                ))}
              </div>
            )}
          </div>

          <div className="flex flex-col items-end gap-1.5 shrink-0">
            {issue.type && <TypeBadge type={issue.type} />}
            {issue.status && <StatusBadge status={issue.status} />}
            {priority && <FieldChip field={priority} />}
            {otherFields.map((f) => (
              <FieldChip key={f.issue_field_id} field={f} />
            ))}

            {issue.assignees.length > 0 && (
              <div className="flex -space-x-1.5 pt-0.5">
                {issue.assignees.slice(0, 3).map((a) => (
                  <img
                    key={a.login}
                    src={a.avatar_url}
                    alt={a.login}
                    title={a.login}
                    className="w-5 h-5 rounded-full ring-1 ring-background"
                  />
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 mt-3 pt-3 border-t border-border/40">
          <span className="flex items-center gap-1.5 text-[10px] text-muted-foreground/60">
            <ChatCircleText weight="bold" className="w-3.5 h-3.5" />
            {issue.comments > 0 ? `${issue.comments} comments` : "No comments"}
          </span>
          {subs && subs.total > 0 && (
            <span
              className="flex items-center gap-1.5 text-[10px] text-muted-foreground/60"
              title={`${subs.completed} of ${subs.total} sub-issues complete`}
            >
              <TreeStructure weight="bold" className="w-3 h-3" />
              {subs.completed}/{subs.total} sub-issues
            </span>
          )}
          {deps && deps.blocked_by > 0 && (
            <span className="flex items-center gap-1.5 text-[10px] text-rose-300/70">
              <Prohibit weight="bold" className="w-3 h-3" />
              blocked by {deps.blocked_by}
            </span>
          )}
          {deps && deps.blocking > 0 && (
            <span className="flex items-center gap-1.5 text-[10px] text-amber-300/70">
              <ArrowsSplit weight="bold" className="w-3 h-3" />
              blocks {deps.blocking}
            </span>
          )}
          {issue.milestone && (
            <span className="flex items-center gap-1.5 text-[10px] text-muted-foreground/50">
              <Tag weight="bold" className="w-3 h-3" />
              {issue.milestone.title}
            </span>
          )}
          <a
            href={issue.html_url}
            target="_blank"
            rel="noreferrer"
            className="flex items-center gap-1 text-[10px] text-muted-foreground/40 hover:text-muted-foreground/70 transition-colors ml-auto"
          >
            github
          </a>
        </div>
      </div>
    </div>
  );
}

export function IssueListPage({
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
  onOpenGuide,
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
  onOpenGuide: () => void;
  repoMeta?: RepoMeta | null;
  metaFromCache?: boolean;
  metaStale?: boolean;
  metaCachedAt?: number | null;
  metaRefetch?: () => void;
  metaLoading?: boolean;
}) {
  const [tab, setTab] = useState<StateTab>("open");
  const [issues, setIssues] = useState<IssueItem[]>([]);
  const [page, setPage] = useState(1);
  const [hasNext, setHasNext] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const observerRef = useRef<HTMLDivElement | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const tabRef = useRef(tab);
  tabRef.current = tab;

  const fetchIssues = useCallback(
    async (pageNum: number, state: StateTab) => {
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
        const { data } = await cachedFetch<{ issues: IssueItem[]; hasNext: boolean }>(
          `/api/github/${owner}/${repo}/issues?${params}`,
          "issues",
          { signal: controller.signal },
        );
        if (controller.signal.aborted) return;
        if (tabRef.current !== state) return;
        setIssues((prev) => (pageNum === 1 ? data.issues : [...prev, ...data.issues]));
        setHasNext(data.hasNext);
        setPage(pageNum);
      } catch (e: any) {
        if (e.name !== "AbortError") setError(e.message);
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    },
    [owner, repo],
  );

  useEffect(() => {
    setIssues([]);
    setPage(1);
    setHasNext(true);
    setError(null);
    fetchIssues(1, tab);
  }, [tab, fetchIssues]);

  useEffect(() => {
    const sentinel = observerRef.current;
    const root = scrollRef.current;
    if (!sentinel || !root) return;
    const obs = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting && hasNext && !loading) {
          fetchIssues(page + 1, tab);
        }
      },
      { root, rootMargin: "200px" },
    );
    obs.observe(sentinel);
    return () => obs.disconnect();
  }, [hasNext, loading, page, tab, fetchIssues]);

  const handleNavigateIssue = useCallback(
    (number: number) => {
      onNavigateUrl(`${owner}/${repo}/issues/${number}`);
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
          onOpenGuide={onOpenGuide}
        >
          <RepoTabs owner={owner} repo={repo} active="issues" onNavigateUrl={onNavigateUrl} />
        </AppShell>

        <main className="relative z-10 max-w-3xl mx-auto px-6 py-6">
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

          <div className="flex flex-wrap items-center gap-x-3 gap-y-2 mb-5">
            <h1 className="text-lg font-semibold text-foreground/80">Issues</h1>

            <div className="flex items-center gap-1.5">
              <StateTabButton active={tab === "open"} label="Open" onClick={() => setTab("open")} />
              <StateTabButton active={tab === "closed"} label="Closed" onClick={() => setTab("closed")} />
              <StateTabButton active={tab === "all"} label="All" onClick={() => setTab("all")} />
            </div>
          </div>

          {error && issues.length === 0 ? (
            <ApiErrorPage error={error} onRetry={() => fetchIssues(1, tab)} />
          ) : (
            <>
              {error && <InlineError message={errorSummary(error)} className="mb-4" />}

              <div ref={scrollRef} className="max-h-[calc(100vh-220px)] overflow-y-auto pr-1">
                <div className="space-y-3">
                  {issues.map((issue) => (
                    <IssueCard
                      key={issue.number}
                      issue={issue}
                      onNavigate={() => handleNavigateIssue(issue.number)}
                    />
                  ))}
                </div>

                {issues.length === 0 && !loading && !error && (
                  <div className="py-16 text-center">
                    {tab === "closed" ? (
                      <CheckCircle weight="bold" className="w-8 h-8 text-muted-foreground/20 mx-auto mb-3" />
                    ) : (
                      <DotOutline weight="bold" className="w-8 h-8 text-muted-foreground/20 mx-auto mb-3" />
                    )}
                    <p className="text-muted-foreground/50 text-sm">
                      No {tab !== "all" ? tab : ""} issues found
                    </p>
                  </div>
                )}

                {loading && !error && (
                  <div className="space-y-3 py-4 animate-pulse">
                    {Array.from({ length: 3 }).map((_, i) => (
                      <div key={i} className="rounded-xl bg-card ring-1 ring-border p-4 space-y-2">
                        <div className="h-4 bg-secondary rounded w-2/3" />
                        <div className="h-3 bg-secondary rounded w-1/3" />
                        <div className="h-3 bg-secondary rounded w-5/6" />
                      </div>
                    ))}
                  </div>
                )}

                <div ref={observerRef} className="h-1" />
              </div>
            </>
          )}
        </main>
      </div>
    </ErrorBoundary>
  );
}
