import { useState, useEffect, useCallback, useMemo } from "react";
import {
  ArrowSquareOut,
  Bell,
  ChatCircleText,
  Folders,
  FolderOpen,
  GitCommit,
  GitPullRequest,
  Star,
  Tag,
  Users,
  UsersThree,
} from "@phosphor-icons/react";
import { cachedFetch } from "../lib/cachedFetch";
import { useApi } from "../lib/useApi";
import { Skeleton } from "../components/ui/Skeleton";
import { InlineError } from "../components/ui/InlineError";
import { TabStrip } from "../components/ui/TabStrip";
import { RepoSplit } from "../components/home/RepoSplit";
import { RepoInspector } from "../components/home/RepoInspector";
import { QuickOpen, type QuickOpenEntry } from "../components/home/QuickOpen";
import { AppShell } from "../components/layout/AppShell";
import { HomeTab } from "../components/layout/RepoTabs";
import { useCachedRepos } from "../lib/hooks/useCachedRepos";
import {
  repoEntryFromCached,
  repoEntryFromUserRepo,
  type RepoEntry,
} from "../lib/repoEntry";
import { timeAgo } from "../lib/utils";
import type {
  NotificationKind,
  UserNotification,
  UserProfileResponse,
} from "./types/user";

interface Repo {
  id: number;
  name: string;
  full_name: string;
  description: string;
  private: boolean;
  stargazers_count: number;
  forks_count: number;
  language: string;
  updated_at: string;
  html_url: string;
  owner: { login: string; avatar_url: string };
}

type ReposTab = "recent" | "yours";

const PRESETS = [
  { label: "sindresorhus/got", hint: "HTTP client" },
  { label: "facebook/react", hint: "UI framework" },
  { label: "ghostty-org/ghostty/pull/12291", hint: "Large PR" },
] as const;

const KIND_ICON: Record<NotificationKind, typeof GitPullRequest> = {
  issue: ChatCircleText,
  pull: GitPullRequest,
  discussion: ChatCircleText,
  commit: GitCommit,
  release: Tag,
  other: Bell,
};

function StatCard({
  icon: Icon,
  value,
  label,
}: {
  icon: typeof Star;
  value: string;
  label: string;
}) {
  return (
    <div className="rounded-xl border border-border bg-card px-4 py-3">
      <div className="flex items-center gap-1.5 text-[10px] uppercase tracking-[0.12em] text-muted-foreground/45">
        <Icon weight="bold" className="w-3 h-3" />
        {label}
      </div>
      <div className="mt-1 text-lg font-semibold tabular-nums text-foreground/85">
        {value}
      </div>
    </div>
  );
}

/** Shown when this browser has never opened a repo — plus the presets to try. */
function RecentEmpty({ onPick }: { onPick: (value: string) => void }) {
  return (
    <div>
      <div className="rounded-xl border border-dashed border-border/70 px-4 py-8 text-center">
        <FolderOpen weight="bold" className="mx-auto mb-2 h-5 w-5 text-muted-foreground/25" />
        <p className="text-xs text-muted-foreground/60">Nothing opened yet in this browser.</p>
        <p className="mt-1 text-[11px] text-muted-foreground/40">
          Repos you open are cached locally and land here for one-click access.
        </p>
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <span className="text-[10px] uppercase tracking-[0.12em] text-muted-foreground/40">
          Try
        </span>
        {PRESETS.map((preset) => (
          <button
            key={preset.label}
            type="button"
            onClick={() => onPick(preset.label)}
            className="rounded-full border border-border bg-secondary/40 px-2.5 py-1 font-mono text-[10px] text-muted-foreground/60 transition-colors hover:bg-secondary hover:text-foreground/80"
            title={preset.hint}
          >
            {preset.label}
          </button>
        ))}
      </div>
    </div>
  );
}

export function HomePage({
  input,
  onInputChange,
  onSearch,
  onNavigateRepo,
  onNavigateUrl,
  authUser,
  onOpenCommands,
  theme,
  onToggleTheme,
  onLogout,
}: {
  input: string;
  onInputChange: (value: string) => void;
  onSearch: (e: React.FormEvent) => void;
  onNavigateRepo: (owner: string, repo: string) => void;
  onNavigateUrl: (url: string) => void;
  authUser: { login: string; avatar_url: string } | null;
  onOpenCommands: () => void;
  theme: "dark" | "light";
  onToggleTheme: () => void;
  onLogout: () => void;
}) {
  const { repos: cachedRepos } = useCachedRepos();

  const profile = useApi<UserProfileResponse>("/api/user", { cache: "user_profile" });
  const messages = useApi<{ notifications: UserNotification[] }>(
    "/api/user/notifications?per_page=20",
    { cache: "notifications" },
  );

  const [repos, setRepos] = useState<Repo[]>([]);
  const [reposLoading, setReposLoading] = useState(false);
  const [reposError, setReposError] = useState<string | null>(null);
  const [activeRepo, setActiveRepo] = useState<{
    entry: RepoEntry;
    row: HTMLElement | null;
  } | null>(null);
  const [reposAttempt, setReposAttempt] = useState(0);
  const [tab, setTab] = useState<ReposTab | null>(null);
  // Focusing the quick-open box is a request to see your own repos, so the list
  // starts loading then instead of waiting for the "Your repositories" tab.
  const [searchEngaged, setSearchEngaged] = useState(false);

  const user = profile.data?.user ?? null;
  const login = user?.login ?? authUser?.login ?? null;
  const canListRepos = Boolean(profile.data) || Boolean(authUser);

  // Cached repos are instant, so they lead whenever there is history.
  const activeTab: ReposTab =
    tab ?? (cachedRepos && cachedRepos.length > 0 ? "recent" : "yours");

  // Load the API repo list only when it is actually wanted — the "Your
  // repositories" tab or the quick-open suggestions. The home screen must not
  // spend a request nobody asked for, and `user_repos` is cached, so focusing
  // the box repeatedly costs nothing.
  const wantsRepos = (activeTab === "yours" || searchEngaged) && canListRepos;
  const reposLoaded = useMemo(
    () => repos.length > 0 || reposError !== null,
    [repos.length, reposError],
  );

  useEffect(() => {
    if (!wantsRepos || (reposLoaded && reposAttempt === 0)) return;
    let cancelled = false;
    setReposLoading(true);
    setReposError(null);
    cachedFetch<{ repos: Repo[] }>("/api/user/repos?per_page=50&sort=updated", "user_repos")
      .then(({ data }) => {
        if (!cancelled) setRepos(data.repos ?? []);
      })
      .catch((err) => {
        if (!cancelled) setReposError(err.message);
      })
      .finally(() => {
        if (!cancelled) setReposLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [wantsRepos, reposLoaded, reposAttempt]);

  const retryRepos = useCallback(() => {
    setReposError(null);
    setReposAttempt((a) => a + 1);
  }, []);

  const notifications = messages.data?.notifications ?? [];
  const viaSession = profile.data?.viaSession ?? Boolean(authUser);
  const unreadCount = notifications.filter((n) => n.unread).length;

  // Both suggestion sources are already in memory: the IndexedDB repo index and
  // the viewer's repo list. Cached wins a collision because it is what the app
  // can open offline.
  const quickOpenEntries = useMemo(() => {
    const entries: QuickOpenEntry[] = [];
    const seen = new Set<string>();

    for (const cached of cachedRepos ?? []) {
      const id = cached.fullName.toLowerCase();
      if (seen.has(id)) continue;
      seen.add(id);
      entries.push({
        owner: cached.owner,
        repo: cached.repo,
        fullName: cached.fullName,
        source: "cached",
        isPrivate: cached.isPrivate,
      });
    }

    for (const repo of repos) {
      const id = repo.full_name.toLowerCase();
      const [owner, name] = repo.full_name.split("/");
      if (!owner || !name || seen.has(id)) continue;
      seen.add(id);
      entries.push({
        owner,
        repo: name,
        fullName: repo.full_name,
        source: "yours",
        isPrivate: repo.private,
      });
    }

    return entries;
  }, [cachedRepos, repos]);

  // `RepoSplit` reports the row under the pointer (and its element, so the card
  // can line up with it); the page renders the card in the right-hand column.
  const handleActiveChange = useCallback(
    (entry: RepoEntry | null, row: HTMLElement | null) => {
      setActiveRepo(entry ? { entry, row } : null);
    },
    [],
  );

  const cachedEntries = useMemo(
    () => (cachedRepos ? cachedRepos.map(repoEntryFromCached) : null),
    [cachedRepos],
  );
  const userEntries = useMemo(
    () => repos.map(repoEntryFromUserRepo).filter((entry): entry is RepoEntry => entry !== null),
    [repos],
  );

  const greeting = user?.name?.split(" ")[0] ?? login ?? "there";
  const ghUrl = login ? `https://github.com/${login}` : "https://github.com";
  const stats = user
    ? [
        { icon: Folders, value: user.public_repos.toLocaleString(), label: "Repos" },
        { icon: Users, value: user.followers.toLocaleString(), label: "Followers" },
        { icon: UsersThree, value: user.following.toLocaleString(), label: "Following" },
      ]
    : [];

  return (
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
        showSearch={false}
      >
        <HomeTab active />
      </AppShell>

      <div className="relative z-10 mx-auto w-full max-w-screen-2xl px-4 py-8 sm:px-6 sm:py-10">
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_3fr_1fr] lg:items-start">
          {/* Left rail — who you are and what came in */}
          <aside className="min-w-0 space-y-4">
            {/* Identity + greeting */}
            <header className="animate-fade-up">
              <div className="flex items-start gap-4">
                {(user?.avatar_url ?? authUser?.avatar_url) ? (
                  <img
                    src={user?.avatar_url ?? authUser?.avatar_url}
                    alt={login ?? "avatar"}
                    className="w-14 h-14 rounded-full ring-1 ring-border"
                  />
                ) : (
                  <Skeleton className="w-14 h-14 rounded-full" />
                )}
                <div className="flex-1 min-w-0">
                  <h1 className="text-2xl font-semibold tracking-tight text-foreground">
                    {profile.loading && !user ? (
                      <Skeleton className="h-7 w-48 rounded" />
                    ) : (
                      <>Hi, {greeting} 👋</>
                    )}
                  </h1>
                  <p className="mt-1 text-sm text-muted-foreground/75 truncate">
                    {user?.bio ??
                      (user
                        ? "Welcome back to Granarium."
                        : "A hyper-performant, stylish frontend for GitHub repositories.")}
                  </p>
                  <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground/50">
                    {login && <span className="font-mono">@{login}</span>}
                    {!viaSession && login && (
                      <span className="rounded-full border border-border bg-secondary/40 px-2 py-[1px] text-[10px]">
                        guest · server token
                      </span>
                    )}
                    {user?.location && <span>· {user.location}</span>}
                  </div>
                </div>
              </div>
            </header>

            {/* GitHub stats */}
            {stats.length > 0 && (
              <section className="grid grid-cols-2 gap-2 animate-fade-up">
                {stats.map((stat) => (
                  <StatCard key={stat.label} {...stat} />
                ))}
                <StatCard
                  icon={FolderOpen}
                  value={(cachedRepos?.length ?? 0).toLocaleString()}
                  label="Cached here"
                />
              </section>
            )}

            {/* Messages */}
            <section className="animate-fade-up">
              <div className="mb-2 flex items-center gap-2">
                <h2 className="text-sm font-semibold text-foreground/80">Messages</h2>
                {unreadCount > 0 && (
                  <span className="rounded-full bg-accent px-2 py-[1px] text-[10px] font-medium text-accent-foreground tabular-nums">
                    {unreadCount} unread
                  </span>
                )}
              </div>

              {messages.loading && !messages.data && (
                <div className="space-y-1">
                  {Array.from({ length: 3 }).map((_, i) => (
                    <div
                      key={i}
                      className="flex items-center gap-3 rounded-xl border border-border bg-card px-4 py-3"
                    >
                      <Skeleton className="w-4 h-4 rounded shrink-0" />
                      <Skeleton className="h-3.5 flex-1 rounded" />
                      <Skeleton className="h-3 w-12 rounded" />
                    </div>
                  ))}
                </div>
              )}

              {!messages.loading && messages.error && (
                <p className="rounded-xl border border-dashed border-border/70 px-4 py-4 text-xs text-muted-foreground/55">
                  {messages.statusCode === 401
                    ? "Messages need a signed-in session or a server token."
                    : messages.error}
                </p>
              )}

              {!messages.error && !messages.loading && notifications.length === 0 && (
                <p className="rounded-xl border border-dashed border-border/70 px-4 py-4 text-xs text-muted-foreground/55">
                  You're all caught up — no unread notifications.
                </p>
              )}

              {notifications.length > 0 && (
                <ul className="space-y-1">
                  {notifications.slice(0, 8).map((n) => {
                    const Icon = KIND_ICON[n.kind] ?? Bell;
                    const opensInApp =
                      (n.kind === "issue" || n.kind === "pull") && n.number !== null;
                    return (
                      <li key={n.id}>
                        <button
                          type="button"
                          onClick={() =>
                            opensInApp
                              ? onNavigateUrl(
                                  `${n.repoOwner}/${n.repoName}/${n.kind === "pull" ? "pull" : "issues"}/${n.number}`,
                                )
                              : onNavigateRepo(n.repoOwner, n.repoName)
                          }
                          className="w-full text-left flex items-start gap-3 px-4 py-2.5 rounded-xl bg-card border border-border hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-foreground/25 transition-all duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] group"
                        >
                          <Icon
                            weight="bold"
                            className="mt-0.5 w-4 h-4 shrink-0 text-muted-foreground/55 group-hover:text-foreground/70 transition-colors"
                          />
                          <span className="flex-1 min-w-0">
                            <span className="block truncate text-[13px] text-foreground/85 group-hover:text-foreground transition-colors">
                              {n.title}
                            </span>
                            <span className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[10px] text-muted-foreground/50">
                              <span className="font-mono">{n.repoFullName}</span>
                              <span>· {n.reason.replace(/_/g, " ")}</span>
                            </span>
                          </span>
                          <span className="shrink-0 text-[10px] tabular-nums text-muted-foreground/40">
                            {timeAgo(n.updatedAt)}
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}

              {notifications.length > 0 && (
                <a
                  href="https://github.com/notifications"
                  target="_blank"
                  rel="noreferrer"
                  className="mt-2 inline-flex items-center gap-1 text-[11px] text-muted-foreground/45 hover:text-muted-foreground transition-colors"
                >
                  All notifications on GitHub
                  <ArrowSquareOut weight="bold" className="w-3 h-3" />
                </a>
              )}
            </section>
          </aside>

          {/* Centre — search over the repo list */}
          <div className="min-w-0 space-y-4">
            <QuickOpen
              value={input}
              onChange={onInputChange}
              onSubmit={onSearch}
              entries={quickOpenEntries}
              onOpen={(owner, repo) => {
                setSearchEngaged(true);
                onNavigateRepo(owner, repo);
              }}
              onFocus={() => setSearchEngaged(true)}
            />

            <section className="animate-fade-up">
              <TabStrip
                className="mb-2"
                value={activeTab}
                onChange={setTab}
                tabs={[
                  { id: "recent", label: "Recently opened", count: cachedRepos?.length ?? null },
                  ...(canListRepos
                    ? [{ id: "yours" as ReposTab, label: "Your repositories", count: repos.length || null }]
                    : []),
                ]}
              />

              {activeTab === "recent" ? (
                <RepoSplit
                  entries={cachedEntries}
                  onOpen={onNavigateRepo}
                  onActiveChange={handleActiveChange}
                  empty={<RecentEmpty onPick={onInputChange} />}
                />
              ) : reposLoading && repos.length === 0 ? (
                <RepoSplit
                  entries={null}
                  onOpen={onNavigateRepo}
                  onActiveChange={handleActiveChange}
                />
              ) : reposError ? (
                <div className="space-y-2">
                  <InlineError message={reposError} />
                  <button
                    type="button"
                    onClick={retryRepos}
                    className="rounded-lg border border-border bg-card px-3 py-1.5 text-xs text-muted-foreground/70 hover:text-foreground/85 transition-colors"
                  >
                    Retry
                  </button>
                </div>
              ) : (
                <RepoSplit
                  entries={userEntries}
                  onOpen={onNavigateRepo}
                  onActiveChange={handleActiveChange}
                  empty={
                    <p className="py-8 text-center text-sm text-muted-foreground/55">
                      No repositories found.
                    </p>
                  }
                />
              )}
            </section>
          </div>

          {/* Right — the inspector the list points at */}
          <div className="min-w-0 lg:self-stretch">
            <RepoInspector
              entry={activeRepo?.entry ?? null}
              row={activeRepo?.row ?? null}
              onOpen={onNavigateRepo}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
