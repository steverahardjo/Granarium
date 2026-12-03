import { labelChipStyle } from "../lib/labelStyle";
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

/** One issues-table row: state marker, title + metadata, author, date, comments. */
export function IssueRow({
  issue,
  theme,
  onNavigate,
}: {
  issue: IssueItem;
  theme: "dark" | "light";
  onNavigate: () => void;
}) {
  const priority = priorityField(issue.issue_field_values);
  const subs = issue.sub_issues_summary;
  const deps = issue.issue_dependencies_summary;
  const reason = stateReasonLabel(issue.state_reason);

  return (
    <tr
      onClick={onNavigate}
      className="group cursor-pointer border-b border-border/40 last:border-b-0 odd:bg-secondary/25 hover:bg-secondary/45 transition-colors duration-200"
    >
      <td className="py-2.5 pl-3 pr-2 align-top">
        <div className="flex items-start gap-2.5">
          <span className="pt-[3px] shrink-0">
            {issue.state === "open" ? (
              <DotOutline weight="bold" className="w-3.5 h-3.5 text-emerald-400/80" />
            ) : (
              <CheckCircle weight="bold" className="w-3.5 h-3.5 text-purple-400/80" />
            )}
          </span>

          <div className="min-w-0">
            <span className="block truncate text-[13px] font-medium text-foreground/85 group-hover:text-foreground transition-colors">
              {issue.title}
            </span>

            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 mt-1 text-[10px] text-muted-foreground/55">
              <span className="font-mono tabular-nums">#{issue.number}</span>
              {issue.state === "closed" && <span>{reason ?? "closed"}</span>}
              {issue.type && <TypeBadge type={issue.type} />}
              {issue.status && <StatusBadge status={issue.status} />}
              {priority && <FieldChip field={priority} />}
              {subs && subs.total > 0 && (
                <span
                  className="flex items-center gap-1"
                  title={`${subs.completed} of ${subs.total} sub-issues complete`}
                >
                  <TreeStructure weight="bold" className="w-3 h-3" />
                  {subs.completed}/{subs.total}
                </span>
              )}
              {deps && deps.blocked_by > 0 && (
                <span className="flex items-center gap-1 text-rose-300/70" title="Blocked by">
                  <Prohibit weight="bold" className="w-3 h-3" />
                  {deps.blocked_by}
                </span>
              )}
              {deps && deps.blocking > 0 && (
                <span className="flex items-center gap-1 text-amber-300/70" title="Blocking">
                  <ArrowsSplit weight="bold" className="w-3 h-3" />
                  {deps.blocking}
                </span>
              )}
              {issue.milestone && (
                <span className="flex items-center gap-1 text-muted-foreground/45">
                  <Tag weight="bold" className="w-3 h-3" />
                  {issue.milestone.title}
                </span>
              )}
              {issue.labels.slice(0, 3).map((l) => (
                <span
                  key={l.name}
                  className="px-1.5 py-[1px] rounded-full text-[9px] font-medium border"
                  style={labelChipStyle(l.color, theme)}
                >
                  {l.name}
                </span>
              ))}
              {issue.labels.length > 3 && (
                <span className="text-[9px] text-muted-foreground/35">
                  +{issue.labels.length - 3}
                </span>
              )}
            </div>
          </div>
        </div>
      </td>

      <td className="py-2.5 px-2 align-middle whitespace-nowrap">
        <div className="flex items-center gap-2">
          {issue.user ? (
            <img
              src={issue.user.avatar_url}
              alt={issue.user.login}
              title={`Opened by ${issue.user.login}`}
              className="w-5 h-5 rounded-full ring-1 ring-border"
            />
          ) : (
            <span className="w-5 h-5 rounded-full bg-secondary" />
          )}
          <span className="hidden lg:inline max-w-[110px] truncate text-[11px] text-muted-foreground/70">
            {issue.user?.login ?? "ghost"}
          </span>
        </div>
      </td>

      <td className="hidden md:table-cell py-2.5 px-2 align-middle whitespace-nowrap text-[11px] text-muted-foreground/55">
        <span title={new Date(issue.created_at).toLocaleString()}>
          {timeAgo(issue.created_at)}
        </span>
      </td>

      <td className="py-2.5 pl-2 pr-3 align-middle text-right whitespace-nowrap">
        <span
          className={`inline-flex items-center gap-1 text-[11px] tabular-nums ${
            issue.comments > 0 ? "text-muted-foreground/65" : "text-muted-foreground/30"
          }`}
          title={`${issue.comments} comments`}
        >
          <ChatCircleText weight="bold" className="w-3.5 h-3.5" />
          {issue.comments}
        </span>
      </td>
    </tr>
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
          onOpenCommands={onOpenCommands}
          onHome={onGoHome}
        >
          <RepoTabs
            owner={owner}
            repo={repo}
            active="issues"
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
                <div className="rounded-xl bg-card ring-1 ring-border overflow-hidden">
                  <table className="w-full table-fixed border-collapse text-left">
                    <thead>
                      <tr className="border-b border-border bg-secondary/40">
                        <th
                          scope="col"
                          className="py-2 pl-3 pr-2 text-[10px] font-semibold uppercase tracking-[0.12em] text-muted-foreground/45"
                        >
                          Issue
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
                      {issues.map((issue) => (
                        <IssueRow
                          key={issue.number}
                          issue={issue}
                          theme={theme}
                          onNavigate={() => handleNavigateIssue(issue.number)}
                        />
                      ))}
                    </tbody>
                  </table>

                  {issues.length === 0 && !loading && !error && (
                    <div className="py-16 text-center border-t border-border/40">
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
                    <div className="animate-pulse">
                      {Array.from({ length: 4 }).map((_, i) => (
                        <div
                          key={i}
                          className="flex items-center gap-3 border-b border-border/40 last:border-b-0 odd:bg-secondary/[0.18] px-3 py-3"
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
      </div>
    </ErrorBoundary>
  );
}
