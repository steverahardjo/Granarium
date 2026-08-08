import { useState, useCallback, useEffect } from "react";
import { RepoHeader } from "../components/repo/RepoHeader";
import { LatestCommitBar } from "../components/commits/CommitList";
import { BranchTagSelector } from "../components/repo/BranchTagSelector";
import { FileTreePanel } from "../components/files/FileTreePanel";
import { FileViewerRouter } from "../components/files/FileViewerRouter";
import { AppShell } from "../components/layout/AppShell";
import { ErrorBoundary, ErrorPage } from "../components/ui/ErrorPage";
import { useCodeTheme } from "../lib/hooks/useCodeTheme";
import { useFileSelection } from "../lib/hooks/useFileSelection";
import { Code, GitPullRequest, GitBranch, CaretLeft, CaretRight } from "@phosphor-icons/react";

export function RepoBrowser({
  owner,
  repo,
  repoMeta,
  metaLoading,
  metaError,
  input,
  onInputChange,
  onSearch,
  onNavigateRepo,
  onNavigateUrl,
  theme,
  onToggleTheme,
  authUser,
  onLogout,
  onOpenGuide,
}: {
  owner: string;
  repo: string;
  repoMeta: any;
  metaLoading: boolean;
  metaError: string | null;
  input: string;
  onInputChange: (value: string) => void;
  onSearch: (e: React.FormEvent) => void;
  onNavigateRepo: (owner: string, repo: string) => void;
  onNavigateUrl: (url: string) => void;
  theme: "dark" | "light";
  onToggleTheme: () => void;
  authUser: { login: string; avatar_url: string } | null;
  onLogout: () => void;
  onOpenGuide: () => void;
}) {
  const [branch, setBranch] = useState<string>("main");
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const { codeTheme, setCodeTheme } = useCodeTheme(theme);
  const { fileState, fileLoading, fileError, handleFileSelect, clearSelection } = useFileSelection(owner, repo, branch);

  useEffect(() => {
    handleFileSelect("README.md");
  }, [owner, repo, branch]);

  const handleBranchChange = useCallback((ref: string) => {
    clearSelection();
    setBranch(ref);
  }, [clearSelection]);

  const handleNavigateCommit = useCallback((sha: string) => {
    onNavigateUrl(`${owner}/${repo}/commit/${sha}`);
  }, [owner, repo, onNavigateUrl]);

  const ghUrl = repoMeta?.html_url ?? `https://github.com/${owner}/${repo}`;

  return (
    <div className={`min-h-screen bg-background ${theme}`}>
      <div className="fluid-mesh-bg" />

      <AppShell
        input={input}
        onInputChange={onInputChange}
        onSearch={(e) => {
          e.preventDefault();
          const trimmed = input.trim();
          if (!trimmed) return;
          const parts = trimmed.split("/");
          if (parts.length >= 2) {
            onNavigateRepo(parts[0]!, parts.slice(1).join("/"));
          }
        }}
        theme={theme}
        onToggleTheme={onToggleTheme}
        ghUrl={ghUrl}
        authUser={authUser}
        onLogout={onLogout}
        onOpenGuide={onOpenGuide}
      />

      <nav className="sticky top-0 z-40 bg-background/80 backdrop-blur-md border-b border-border">
        <div className="max-w-screen-2xl mx-auto px-6 flex items-center gap-1 py-1.5">
          <button className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-accent text-accent-foreground ring-1 ring-accent-foreground/10 relative">
            <Code weight="bold" className="w-3.5 h-3.5" />
            Code
            <span className="absolute -bottom-[5px] left-2 right-2 h-[2px] bg-accent rounded-full animate-fade-up" />
          </button>
          <button
            onClick={() => onNavigateUrl(`${owner}/${repo}/pulls`)}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-muted-foreground/70 hover:text-muted-foreground hover:bg-muted transition-colors duration-300"
          >
            <GitPullRequest weight="bold" className="w-3.5 h-3.5" />
            Pull Requests
          </button>
          <button
            onClick={() => onNavigateUrl(`${owner}/${repo}/network`)}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-muted-foreground/70 hover:text-muted-foreground hover:bg-muted transition-colors duration-300"
          >
            <GitBranch weight="bold" className="w-3.5 h-3.5" />
            Network
          </button>
        </div>
      </nav>

      <main className="relative z-10 max-w-screen-2xl mx-auto px-6 py-8">
        <section className="animate-fade-up mb-8">
          {metaLoading && (
            <div className="rounded-[1.25rem] bg-card p-8 animate-pulse">
              <div className="h-8 bg-secondary rounded w-1/3 mb-4" />
              <div className="h-4 bg-secondary rounded w-2/3 mb-6" />
              <div className="flex gap-6">
                <div className="h-4 bg-secondary rounded w-20" />
                <div className="h-4 bg-secondary rounded w-20" />
                <div className="h-4 bg-secondary rounded w-20" />
              </div>
            </div>
          )}
          {metaError && (
            <div className="rounded-[1.25rem] bg-red-400/[0.03] border border-red-400/10 p-6 text-red-400/70 text-sm">
              Failed to load repository: {metaError}
            </div>
          )}
          {repoMeta && <RepoHeader meta={repoMeta} onFileSelect={handleFileSelect} />}
        </section>

        <section className="animate-fade-up mb-8 px-1" style={{ animationDelay: "0.05s", animationFillMode: "both" }}>
          <LatestCommitBar owner={owner} repo={repo} branch={branch} onNavigateCommit={handleNavigateCommit} />
        </section>

        <div className="flex gap-0 animate-fade-up" style={{ animationDelay: "0.1s", animationFillMode: "both" }}>
          <button
            onClick={() => setSidebarOpen(!sidebarOpen)}
            className="shrink-0 w-5 flex items-center justify-center text-muted-foreground/30 hover:text-muted-foreground/60 transition-colors"
            title={sidebarOpen ? "Collapse sidebar" : "Expand sidebar"}
          >
            {sidebarOpen ? (
              <CaretLeft weight="bold" className="w-3.5 h-3.5" />
            ) : (
              <CaretRight weight="bold" className="w-3.5 h-3.5" />
            )}
          </button>
          <aside
            className="flex flex-col gap-4 shrink-0 overflow-hidden transition-all duration-300 ease-[cubic-bezier(0.32,0.72,0,1)]"
            style={{ width: sidebarOpen ? 300 : 0, opacity: sidebarOpen ? 1 : 0 }}
          >
            <div className="rounded-2xl bg-card ring-1 ring-border p-[1px]">
              <div className="rounded-[calc(1rem-1px)] bg-card p-3">
                <BranchTagSelector
                  owner={owner}
                  repo={repo}
                  selectedRef={branch}
                  onSelect={handleBranchChange}
                />
              </div>
            </div>

            <div className="rounded-2xl bg-card ring-1 ring-border p-[1px] flex-1 min-h-0">
              <div className="rounded-[calc(1rem-1px)] bg-card p-3 h-full flex flex-col min-h-0">
                <ErrorBoundary
                  fallback={
                    <div className="p-4 text-center text-sm text-muted-foreground/60">
                      File tree failed to load.
                    </div>
                  }
                >
                  <FileTreePanel
                    owner={owner}
                    repo={repo}
                    branch={branch}
                    onFileSelect={handleFileSelect}
                  />
                </ErrorBoundary>
              </div>
            </div>
          </aside>

          <div className="flex-1 min-w-0 flex flex-col gap-6">
            <div className="min-h-[400px] min-w-0">
              {fileError && (
                <div className="rounded-xl bg-red-400/[0.04] border border-red-400/10 p-4 text-sm text-red-400/80 mb-4">
                  Failed to load file: {fileError}
                </div>
              )}
              <ErrorBoundary
                fallback={
                  <ErrorPage
                    variant="error"
                    message="The file viewer encountered an error. Try selecting a different file or refreshing."
                  />
                }
              >
                <FileViewerRouter
                  fileState={fileState}
                  fileLoading={fileLoading}
                  codeTheme={codeTheme}
                  onCodeThemeChange={setCodeTheme}
                  appTheme={theme}
                />
              </ErrorBoundary>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
