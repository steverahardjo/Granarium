import { useState, useEffect, useCallback } from "react";
import { FolderOpen, Lock, Star, GitFork, Circle, Info } from "@phosphor-icons/react";
import { Listbox, ListboxButton, ListboxOptions, ListboxOption } from "@headlessui/react";
import { cachedFetch } from "../lib/cachedFetch";
import { Skeleton, SkeletonBar } from "../components/ui/Skeleton";
import { ApiErrorPage } from "../components/ui/ErrorPage";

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

export function HomePage({
  onNavigateRepo,
  authUser,
  onOpenGuide,
}: {
  onNavigateRepo: (owner: string, repo: string) => void;
  authUser: { login: string; avatar_url: string } | null;
  onOpenGuide: () => void;
}) {
  const [repos, setRepos] = useState<Repo[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  const retry = useCallback(() => {
    setError(null);
    setLoading(true);
    setAttempt((a) => a + 1);
  }, []);

  useEffect(() => {
    cachedFetch<{ repos: Repo[] }>("/api/user/repos?per_page=50&sort=updated", "user_repos")
      .then(({ data }) => {
        setRepos(data.repos ?? []);
        setLoading(false);
      })
      .catch((err) => {
        setError(err.message);
        setLoading(false);
      });
  }, [attempt]);

  if (loading && !error) {
    return (
      <div className="min-h-screen bg-background">
        <div className="fluid-mesh-bg" />
        <div className="relative z-10 max-w-2xl mx-auto px-6 py-16 animate-fade-up">
          <div className="flex items-center gap-4 mb-10">
            <Skeleton className="w-12 h-12 rounded-full" />
            <div className="flex-1 space-y-2">
              <Skeleton className="h-6 w-40 rounded" />
              <Skeleton className="h-3 w-24 rounded" />
            </div>
          </div>
          <div className="space-y-3">
            {Array.from({ length: 8 }).map((_, i) => (
              <div
                key={i}
                className="flex items-start gap-3 p-4 rounded-xl border border-border/40 bg-card/40"
              >
                <Skeleton className="w-4 h-4 rounded mt-0.5 shrink-0" />
                <div className="flex-1 min-w-0 space-y-2">
                  <Skeleton className="h-4 w-2/3 rounded" />
                  <Skeleton className="h-3 w-full rounded" />
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  <Skeleton className="h-3 w-16 rounded" />
                  <Skeleton className="h-3 w-8 rounded" />
                  <Skeleton className="h-3 w-8 rounded" />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (error) {
    return <ApiErrorPage fullScreen error={error} onRetry={retry} />;
  }

  return (
    <div className="min-h-screen bg-background">
      <div className="fluid-mesh-bg" />
      <div className="relative z-10 max-w-2xl mx-auto px-6 py-16">
        <div className="animate-fade-up">
          {authUser && (
            <div className="flex items-center gap-4 mb-10">
              <img
                src={authUser.avatar_url}
                alt={authUser.login}
                className="w-12 h-12 rounded-full ring-1 ring-border"
              />
              <div className="flex-1">
                <h1 className="text-xl font-semibold text-foreground">
                  {authUser.login}
                </h1>
                <p className="text-muted-foreground text-sm">
                  Your repositories
                </p>
              </div>
              <button
                onClick={onOpenGuide}
                className="p-2 rounded-lg text-muted-foreground/40 hover:text-muted-foreground hover:bg-muted transition-colors duration-200"
                title="Keyboard shortcuts (Esc)"
              >
                <Info weight="bold" className="w-4 h-4" />
              </button>
            </div>
          )}

          <div className="space-y-1">
            {repos.map((repo) => (
              <button
                key={repo.id}
                onClick={() => {
                  const [owner, reponame] = repo.full_name.split("/");
                  if (owner && reponame) onNavigateRepo(owner, reponame);
                }}
                className="w-full text-left flex items-center gap-3 px-4 py-3 rounded-xl
                  bg-card border border-border hover:bg-secondary
                  transition-all duration-300 ease-[cubic-bezier(0.32,0.72,0,1)]
                  group"
              >
                <div className="shrink-0 text-muted-foreground/60 group-hover:text-accent-foreground transition-colors duration-300">
                  {repo.private ? (
                    <Lock weight="bold" className="w-4 h-4" />
                  ) : (
                    <FolderOpen weight="bold" className="w-4 h-4" />
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="text-sm font-medium text-foreground group-hover:text-foreground/90 truncate">
                    {repo.full_name}
                  </div>
                  {repo.description && (
                    <div className="text-xs text-muted-foreground/55 truncate mt-0.5">
                      {repo.description}
                    </div>
                  )}
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  {repo.language && (
                    <span className="flex items-center gap-1 text-[11px] text-muted-foreground/55">
                      <Circle weight="fill" className="w-1.5 h-1.5" />
                      {repo.language}
                    </span>
                  )}
                  <span className="flex items-center gap-1 text-[11px] text-muted-foreground/55">
                    <Star weight="bold" className="w-3 h-3" />
                    {repo.stargazers_count}
                  </span>
                </div>
              </button>
            ))}
          </div>

          {repos.length === 0 && (
            <p className="text-muted-foreground text-sm text-center py-12">
              No repositories found.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
