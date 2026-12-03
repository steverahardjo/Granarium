import { useState, useEffect, useCallback, useRef } from "react";
import {
  ArrowLeft,
  ArrowSquareOut,
  ChatCircleText,
  ClockCounterClockwise,
  GitPullRequest,
  Prohibit,
  ArrowsSplit,
  Tag,
  TreeStructure,
} from "@phosphor-icons/react";
import { AppShell } from "../components/layout/AppShell";
import { RepoTabs } from "../components/layout/RepoTabs";
import { ErrorBoundary, ApiErrorPage } from "../components/ui/ErrorPage";
import { InlineError } from "../components/ui/InlineError";
import { errorSummary } from "../lib/apiError";
import { Skeleton } from "../components/ui/Skeleton";
import { MarkdownRenderer } from "../components/markdown/MarkdownRenderer";
import { useApi } from "../lib/useApi";
import { cachedFetch } from "../lib/cachedFetch";
import { timeAgo } from "../lib/utils";
import {
  FieldChip,
  IssueRefRow,
  MetaSection,
  StateBadge,
  StatusBadge,
  TypeBadge,
} from "../components/issues/IssueMeta";
import { fieldValueLabel, priorityField } from "../lib/issueMetadata";
import type { IssuePlanning, LinkedPullRequest } from "../lib/issueMetadata";
import type { IssueItem } from "./IssueListPage";

interface CommentItem {
  id: number;
  body: string;
  created_at: string;
  updated_at: string;
  user: { login: string; avatar_url: string } | null;
  html_url: string;
}

interface TimelineEvent {
  id?: number | string;
  event: string;
  created_at: string;
  actor: { login: string; avatar_url: string } | null;
  commit_id?: string;
  label?: { name: string; color: string };
  assignee?: { login: string };
  milestone?: { title: string };
  rename?: { from: string; to: string };
  source?: { issue?: { number: number; title: string; html_url: string } };
}

const COMMENTS_PER_PAGE = 30;

function AuthorRow({
  user,
  createdAt,
  verb = "opened this",
}: {
  user: { login: string; avatar_url: string } | null;
  createdAt: string;
  verb?: string;
}) {
  return (
    <div className="flex items-center gap-2 mb-3">
      {user ? (
        <img src={user.avatar_url} alt={user.login} className="w-6 h-6 rounded-full ring-1 ring-border" />
      ) : (
        <div className="w-6 h-6 rounded-full bg-secondary" />
      )}
      <span className="text-xs font-semibold text-foreground/80">
        {user?.login ?? "ghost"}
      </span>
      <span className="text-[10px] text-muted-foreground/50">
        {verb} {timeAgo(createdAt)}
      </span>
    </div>
  );
}

function CommentCard({ comment }: { comment: CommentItem }) {
  return (
    <div className="rounded-xl bg-card ring-1 ring-border overflow-hidden">
      <div className="px-4 py-2.5 border-b border-border/50 bg-secondary/40">
        <AuthorRow user={comment.user} createdAt={comment.created_at} verb="commented" />
      </div>
      <div className="px-4 py-3 md-renderer text-sm">
        <MarkdownRenderer content={comment.body} />
      </div>
    </div>
  );
}

function eventLabel(event: TimelineEvent): string {
  switch (event.event) {
    case "closed":
      return "closed this";
    case "reopened":
      return "reopened this";
    case "labeled":
      return `added the ${event.label?.name ?? "label"} label`;
    case "unlabeled":
      return `removed the ${event.label?.name ?? "label"} label`;
    case "assigned":
      return `assigned ${event.assignee?.login ?? "someone"}`;
    case "unassigned":
      return `unassigned ${event.assignee?.login ?? "someone"}`;
    case "milestoned":
      return `added this to the ${event.milestone?.title ?? "milestone"} milestone`;
    case "demilestoned":
      return "removed this from the milestone";
    case "renamed":
      return `changed the title from “${event.rename?.from ?? "?"}” to “${event.rename?.to ?? "?"}”`;
    case "committed":
      return `committed ${event.commit_id?.slice(0, 7) ?? ""}`;
    case "cross-referenced":
      return "referenced this issue";
    case "referenced":
      return "referenced this issue";
    case "merged":
      return "merged this";
    default:
      return event.event.replace(/_/g, " ");
  }
}

function TimelineSection({
  owner,
  repo,
  issueNumber,
}: {
  owner: string;
  repo: string;
  issueNumber: number;
}) {
  const [open, setOpen] = useState(false);
  const [events, setEvents] = useState<TimelineEvent[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    if (!open || loaded) return;
    setLoading(true);
    cachedFetch<{ events: TimelineEvent[]; hasNext: boolean }>(
      `/api/github/${owner}/${repo}/issues/${issueNumber}/timeline?per_page=100`,
      "issues",
    )
      .then(({ data }) => {
        setEvents(
          (data.events ?? []).filter((e) =>
            ["closed", "reopened", "labeled", "unlabeled", "assigned", "unassigned",
             "milestoned", "demilestoned", "renamed", "committed", "cross-referenced",
             "referenced", "merged"].includes(e.event),
          ),
        );
        setLoaded(true);
      })
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, [open, loaded, owner, repo, issueNumber]);

  return (
    <div className="rounded-xl bg-card ring-1 ring-border overflow-hidden">
      <button
        onClick={() => setOpen((v) => !v)}
        className="w-full flex items-center gap-2 px-4 py-2.5 text-[11px] font-medium text-muted-foreground/70 hover:text-muted-foreground transition-colors"
      >
        <ClockCounterClockwise weight="bold" className="w-3.5 h-3.5" />
        Activity
        {loaded && events.length > 0 && (
          <span className="text-[10px] text-muted-foreground/40 tabular-nums">{events.length}</span>
        )}
        <span className="ml-auto text-[10px] text-muted-foreground/40">{open ? "hide" : "show"}</span>
      </button>

      {open && (
        <div className="px-4 pb-3 border-t border-border/40">
          {loading && (
            <div className="space-y-2 py-3 animate-pulse">
              {Array.from({ length: 3 }).map((_, i) => (
                <div key={i} className="h-3 bg-secondary rounded w-2/3" />
              ))}
            </div>
          )}
          {error && <InlineError message={errorSummary(error)} className="my-3 text-xs" />}
          {!loading && !error && events.length === 0 && (
            <p className="py-3 text-[11px] text-muted-foreground/40">No recorded activity.</p>
          )}
          <ul className="py-2 space-y-2">
            {events.map((e, i) => (
              <li key={e.id ?? `${e.event}-${i}`} className="flex items-center gap-2 text-[11px] text-muted-foreground/60">
                {e.actor ? (
                  <img src={e.actor.avatar_url} alt={e.actor.login} className="w-4 h-4 rounded-full" />
                ) : (
                  <span className="w-4 h-4 rounded-full bg-secondary" />
                )}
                <span className="font-medium text-foreground/70">{e.actor?.login ?? "ghost"}</span>
                <span>{eventLabel(e)}</span>
                <span className="ml-auto text-[10px] text-muted-foreground/35">{timeAgo(e.created_at)}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

function LinkedPRRow({ pr }: { pr: LinkedPullRequest }) {
  const tone =
    pr.state === "MERGED"
      ? "text-purple-400/75"
      : pr.state === "OPEN"
        ? "text-emerald-400/75"
        : "text-rose-400/70";
  return (
    <a
      href={pr.url}
      target="_blank"
      rel="noreferrer"
      title={pr.title}
      className="flex items-center gap-1.5 group"
    >
      <GitPullRequest weight="bold" className={`w-3 h-3 shrink-0 ${tone}`} />
      <span className="flex-1 min-w-0 truncate text-[11px] text-muted-foreground/75 group-hover:text-foreground/85 transition-colors">
        {pr.title}
      </span>
      <span className="shrink-0 font-mono text-[10px] text-muted-foreground/40 tabular-nums">
        #{pr.number}
      </span>
    </a>
  );
}

/**
 * The metadata column. GitHub splits issue metadata into two layers and this
 * follows that split, mirroring Linear's single-issue panel:
 *   issue-level  → status, type, fields, people, labels, milestone, hierarchy
 *   relations    → dependencies (separate API) and linked PRs (GraphQL)
 */
function IssueSidebar({
  issue,
  planning,
  owner,
  repo,
  onNavigateUrl,
}: {
  issue: IssueItem;
  planning: IssuePlanning | null;
  owner: string;
  repo: string;
  onNavigateUrl: (url: string) => void;
}) {
  const fields = issue.issue_field_values.filter((f) => fieldValueLabel(f));
  const subs = planning?.subIssues ?? [];
  const blockedBy = planning?.blockedBy ?? [];
  const blocking = planning?.blocking ?? [];
  const linked = planning?.linkedPullRequests ?? [];
  const parent = planning?.parent ?? null;

  const deps = issue.issue_dependencies_summary;
  const blockedByCount = deps?.total_blocked_by ?? blockedBy.length;
  const blockingCount = deps?.total_blocking ?? blocking.length;

  const completed =
    issue.sub_issues_summary?.completed ?? subs.filter((s) => s.state === "closed").length;
  const total = issue.sub_issues_summary?.total ?? subs.length;
  const percent = total > 0 ? Math.round((completed / total) * 100) : 0;

  return (
    <aside className="mt-6 lg:mt-0 space-y-3 lg:sticky lg:top-20 lg:self-start">
      <MetaSection title="Planning">
        <div className="flex flex-wrap items-center gap-1.5">
          {issue.status ? (
            <StatusBadge status={issue.status} />
          ) : (
            <span className="text-[11px] text-muted-foreground/40">No planning status</span>
          )}
          {issue.type && <TypeBadge type={issue.type} />}
        </div>
        {fields.length > 0 && (
          <dl className="space-y-1.5 pt-1">
            {fields.map((f) => (
              <div
                key={f.issue_field_id}
                className="flex items-start justify-between gap-2 text-[11px]"
              >
                <dt className="text-muted-foreground/55">{f.issue_field_name}</dt>
                <dd className="text-right font-medium text-foreground/80">
                  {fieldValueLabel(f)}
                </dd>
              </div>
            ))}
          </dl>
        )}
      </MetaSection>

      <MetaSection title="People">
        {issue.user && (
          <div className="flex items-center gap-2">
            <img
              src={issue.user.avatar_url}
              alt={issue.user.login}
              className="w-4 h-4 rounded-full ring-1 ring-border"
            />
            <span className="text-[11px] text-muted-foreground/75">{issue.user.login}</span>
            <span className="ml-auto text-[10px] text-muted-foreground/35">author</span>
          </div>
        )}
        {issue.assignees.length > 0 ? (
          issue.assignees.map((a) => (
            <div key={a.login} className="flex items-center gap-2">
              <img
                src={a.avatar_url}
                alt={a.login}
                className="w-4 h-4 rounded-full ring-1 ring-border"
              />
              <span className="text-[11px] text-muted-foreground/75">{a.login}</span>
              <span className="ml-auto text-[10px] text-muted-foreground/35">assignee</span>
            </div>
          ))
        ) : (
          <p className="text-[11px] text-muted-foreground/40">No assignees</p>
        )}
      </MetaSection>

      {(parent || total > 0) && (
        <MetaSection title="Hierarchy">
          {parent && (
            <div className="space-y-1">
              <span className="text-[10px] text-muted-foreground/40">Parent</span>
              <IssueRefRow
                owner={owner}
                repo={repo}
                issue={parent}
                onNavigate={onNavigateUrl}
              />
            </div>
          )}
          {total > 0 && (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-[10px] text-muted-foreground/55">
                <span className="flex items-center gap-1.5">
                  <TreeStructure weight="bold" className="w-3 h-3" />
                  Sub-issues
                </span>
                <span className="tabular-nums">
                  {completed}/{total} · {percent}%
                </span>
              </div>
              <div className="h-1 rounded-full bg-secondary overflow-hidden">
                <div
                  className="h-full bg-emerald-400/60 transition-all duration-500"
                  style={{ width: `${percent}%` }}
                />
              </div>
              {subs.slice(0, 6).map((s) => (
                <IssueRefRow
                  key={s.number}
                  owner={owner}
                  repo={repo}
                  issue={s}
                  onNavigate={onNavigateUrl}
                />
              ))}
            </div>
          )}
        </MetaSection>
      )}

      {(blockedByCount > 0 || blockingCount > 0) && (
        <MetaSection title="Dependencies">
          {blockedByCount > 0 && (
            <div className="space-y-1">
              <span className="flex items-center gap-1.5 text-[10px] text-rose-300/70">
                <Prohibit weight="bold" className="w-3 h-3" />
                Blocked by {blockedByCount}
              </span>
              {blockedBy.slice(0, 4).map((d) => (
                <IssueRefRow
                  key={d.number}
                  owner={owner}
                  repo={repo}
                  issue={d}
                  onNavigate={onNavigateUrl}
                />
              ))}
            </div>
          )}
          {blockingCount > 0 && (
            <div className="space-y-1">
              <span className="flex items-center gap-1.5 text-[10px] text-amber-300/70">
                <ArrowsSplit weight="bold" className="w-3 h-3" />
                Blocking {blockingCount}
              </span>
              {blocking.slice(0, 4).map((d) => (
                <IssueRefRow
                  key={d.number}
                  owner={owner}
                  repo={repo}
                  issue={d}
                  onNavigate={onNavigateUrl}
                />
              ))}
            </div>
          )}
        </MetaSection>
      )}

      {linked.length > 0 && (
        <MetaSection title="Development">
          {linked.map((pr) => (
            <LinkedPRRow key={pr.number} pr={pr} />
          ))}
        </MetaSection>
      )}

      <MetaSection title="Details">
        {issue.milestone && (
          <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground/70">
            <Tag weight="bold" className="w-3 h-3 shrink-0" />
            <span className="truncate">{issue.milestone.title}</span>
            {issue.milestone.due_on && (
              <span className="ml-auto shrink-0 text-[10px] text-muted-foreground/40">
                due {issue.milestone.due_on.slice(0, 10)}
              </span>
            )}
          </div>
        )}
        <div className="flex items-center justify-between text-[11px]">
          <span className="text-muted-foreground/55">Created</span>
          <span className="text-muted-foreground/75">{timeAgo(issue.created_at)}</span>
        </div>
        <div className="flex items-center justify-between text-[11px]">
          <span className="text-muted-foreground/55">Updated</span>
          <span className="text-muted-foreground/75">{timeAgo(issue.updated_at)}</span>
        </div>
        {issue.closed_at && (
          <div className="flex items-center justify-between text-[11px]">
            <span className="text-muted-foreground/55">Closed</span>
            <span className="text-muted-foreground/75">{timeAgo(issue.closed_at)}</span>
          </div>
        )}
        <a
          href={issue.html_url}
          target="_blank"
          rel="noreferrer"
          className="flex items-center gap-1.5 pt-1 text-[10px] text-muted-foreground/40 hover:text-muted-foreground/70 transition-colors"
        >
          <ArrowSquareOut weight="bold" className="w-3 h-3" />
          Open on GitHub
        </a>
      </MetaSection>
    </aside>
  );
}

export function IssuePage({
  owner,
  repo,
  issueNumber,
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
}: {
  owner: string;
  repo: string;
  issueNumber: number;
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
}) {
  const { data: issue, error, loading, statusCode, refetch } = useApi<IssueItem>(
    `/api/github/${owner}/${repo}/issues/${issueNumber}`,
    { cache: "issues" },
  );
  // Linear-style planning metadata: status lives on the issue itself, while
  // hierarchy/relations/development need their own GitHub endpoints. The counts
  // already in the issue payload are forwarded as hints so GitHub is only asked
  // for relationships that actually exist.
  const metaUrl = issue
    ? `/api/github/${owner}/${repo}/issues/${issueNumber}/meta?subs=${
        issue.sub_issues_summary?.total ?? 1
      }&blocked=${issue.issue_dependencies_summary?.total_blocked_by ?? 1}&blocking=${
        issue.issue_dependencies_summary?.total_blocking ?? 1
      }&parent=${issue.parent_issue_url ? 1 : 0}`
    : null;
  const { data: planning } = useApi<IssuePlanning>(metaUrl, { cache: "issues" });
  const priority = issue ? priorityField(issue.issue_field_values) : null;

  const [comments, setComments] = useState<CommentItem[]>([]);
  const [page, setPage] = useState(1);
  const [hasNext, setHasNext] = useState(true);
  const [commentsLoading, setCommentsLoading] = useState(false);
  const [commentsError, setCommentsError] = useState<string | null>(null);
  const observerRef = useRef<HTMLDivElement | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const fetchComments = useCallback(
    async (pageNum: number) => {
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;
      setCommentsLoading(true);
      setCommentsError(null);
      try {
        const params = new URLSearchParams({
          page: String(pageNum),
          per_page: String(COMMENTS_PER_PAGE),
        });
        const { data } = await cachedFetch<{ comments: CommentItem[]; hasNext: boolean }>(
          `/api/github/${owner}/${repo}/issues/${issueNumber}/comments?${params}`,
          "issues",
          { signal: controller.signal },
        );
        if (controller.signal.aborted) return;
        setComments((prev) => (pageNum === 1 ? data.comments : [...prev, ...data.comments]));
        setHasNext(data.hasNext);
        setPage(pageNum);
      } catch (e: any) {
        if (e.name !== "AbortError") setCommentsError(e.message);
      } finally {
        if (!controller.signal.aborted) setCommentsLoading(false);
      }
    },
    [owner, repo, issueNumber],
  );

  useEffect(() => {
    setComments([]);
    setPage(1);
    setHasNext(true);
    fetchComments(1);
    return () => abortRef.current?.abort();
  }, [fetchComments]);

  useEffect(() => {
    const sentinel = observerRef.current;
    const root = scrollRef.current;
    if (!sentinel || !root) return;
    const obs = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting && hasNext && !commentsLoading) {
          fetchComments(page + 1);
        }
      },
      { root, rootMargin: "200px" },
    );
    obs.observe(sentinel);
    return () => obs.disconnect();
  }, [hasNext, commentsLoading, page, fetchComments]);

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
          <div className="flex items-center gap-4 mb-5">
            <button
              onClick={onBack}
              className="flex items-center gap-1.5 text-sm text-muted-foreground/70 hover:text-foreground transition-colors shrink-0"
            >
              <ArrowLeft weight="bold" className="w-4 h-4" />
              <span className="hidden sm:inline">{owner}/{repo}</span>
            </button>
            <div className="h-4 w-px bg-border shrink-0" />
            <button
              onClick={() => onNavigateUrl(`${owner}/${repo}/issues`)}
              className="text-sm text-muted-foreground/60 hover:text-muted-foreground transition-colors"
              title="Back to issues"
            >
              Issues
            </button>
            <span className="text-sm text-muted-foreground/30 font-mono">#{issueNumber}</span>
          </div>

          {loading && !error && (
            <div className="space-y-3 animate-pulse">
              <Skeleton className="h-7 w-2/3 rounded" />
              <div className="rounded-xl bg-card ring-1 ring-border p-5 space-y-2">
                <div className="h-4 bg-secondary rounded w-1/3" />
                <div className="h-3 bg-secondary rounded w-full" />
                <div className="h-3 bg-secondary rounded w-5/6" />
              </div>
            </div>
          )}

          {statusCode === 404 && !loading && (
            <div className="py-20 text-center text-muted-foreground/50 text-sm">
              Issue #{issueNumber} was not found in {owner}/{repo}.
            </div>
          )}

          {error && !issue && statusCode !== 404 && (
            <ApiErrorPage error={error} statusCode={statusCode} onRetry={refetch} />
          )}

          {error && issue && <InlineError message={error} className="mb-4" />}

          {issue && (
            <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_300px] lg:gap-8 lg:items-start">
              <div className="min-w-0">
                <div className="flex items-start gap-3 mb-4">
                  <div className="flex-1 min-w-0">
                    <h1 className="text-xl font-bold text-foreground tracking-tight break-words">
                      {issue.title}
                      <span className="ml-2 text-muted-foreground/30 font-mono text-base">
                        #{issue.number}
                      </span>
                    </h1>
                    <div className="flex flex-wrap items-center gap-2 mt-2">
                      <StateBadge state={issue.state} stateReason={issue.state_reason} size="md" />
                      {issue.type && <TypeBadge type={issue.type} />}
                      {priority && <FieldChip field={priority} />}
                      {issue.user && (
                        <span className="text-[11px] text-muted-foreground/60">
                          {issue.user.login} opened this {timeAgo(issue.created_at)}
                        </span>
                      )}
                      <span className="text-[11px] text-muted-foreground/40">
                        · {issue.comments} comments
                      </span>
                      <a
                        href={issue.html_url}
                        target="_blank"
                        rel="noreferrer"
                        className="ml-auto flex items-center gap-1 text-[11px] text-muted-foreground/50 hover:text-muted-foreground transition-colors"
                      >
                        <ArrowSquareOut weight="bold" className="w-3 h-3" />
                        GitHub
                      </a>
                    </div>
                  </div>
                </div>

                {issue.labels.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 mb-4">
                    {issue.labels.map((l) => (
                      <span
                        key={l.name}
                        className="px-2 py-0.5 rounded-full text-[10px] font-medium border"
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

                <div className="rounded-xl bg-card ring-1 ring-border overflow-hidden mb-4">
                  <div className="px-4 py-2.5 border-b border-border/50 bg-secondary/40">
                    <AuthorRow user={issue.user} createdAt={issue.created_at} />
                  </div>
                  <div className="px-4 py-4 md-renderer text-sm">
                    {issue.body?.trim() ? (
                      <MarkdownRenderer content={issue.body} />
                    ) : (
                      <p className="text-muted-foreground/40 text-xs italic">
                        No description provided.
                      </p>
                    )}
                  </div>
                </div>

                <div className="mb-4">
                  <TimelineSection owner={owner} repo={repo} issueNumber={issueNumber} />
                </div>

                <div
                  ref={scrollRef}
                  className="max-h-[calc(100vh-200px)] overflow-y-auto pr-1 space-y-3"
                >
                  {comments.map((c) => (
                    <CommentCard key={c.id} comment={c} />
                  ))}

                  {commentsError && <InlineError message={commentsError} className="text-xs" />}

                  {commentsLoading && (
                    <div className="rounded-xl bg-card ring-1 ring-border p-4 space-y-2 animate-pulse">
                      <div className="h-3 bg-secondary rounded w-1/4" />
                      <div className="h-3 bg-secondary rounded w-full" />
                      <div className="h-3 bg-secondary rounded w-3/4" />
                    </div>
                  )}

                  {!commentsLoading && comments.length === 0 && !commentsError && (
                    <p className="flex items-center gap-2 py-3 text-[11px] text-muted-foreground/40">
                      <ChatCircleText weight="bold" className="w-3.5 h-3.5" />
                      No comments yet.
                    </p>
                  )}

                  <div ref={observerRef} className="h-1" />
                </div>
              </div>

              <IssueSidebar
                issue={issue}
                planning={planning}
                owner={owner}
                repo={repo}
                onNavigateUrl={onNavigateUrl}
              />
            </div>
          )}
        </main>
      </div>
    </ErrorBoundary>
  );
}
