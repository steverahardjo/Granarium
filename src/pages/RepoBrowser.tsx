import { useState, useCallback, useEffect, useRef } from "react";
import { RepoHeader } from "../components/repo/RepoHeader";
import { LatestCommitBar } from "../components/commits/CommitList";
import { BranchTagSelector } from "../components/repo/BranchTagSelector";
import { BranchTreeView } from "../components/branches/BranchTreeView";
import { FileTreePanel } from "../components/files/FileTreePanel";
import { FileViewerRouter } from "../components/files/FileViewerRouter";
import { AppShell } from "../components/layout/AppShell";
import { ErrorBoundary, ErrorPage, ApiErrorPage } from "../components/ui/ErrorPage";
import { InlineError } from "../components/ui/InlineError";
import { SkeletonRepoHeader } from "../components/ui/Skeleton";
import { useCodeTheme } from "../lib/hooks/useCodeTheme";
import { useFileSelection } from "../lib/hooks/useFileSelection";
import { Code, GitPullRequest, GitBranch, CaretLeft, CaretRight, SidebarSimple, ChatCircleText } from "@phosphor-icons/react";

export function RepoBrowser({
  owner,
  repo,
  repoMeta,
  metaLoading,
  metaError,
  metaRefetch,
  metaFromCache,
  metaStale,
  metaCachedAt,
  input,
  onInputChange,
  onSearch,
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
  metaRefetch?: () => void;
  metaFromCache?: boolean;
  metaStale?: boolean;
  metaCachedAt?: number | null;
  input: string;
  onInputChange: (value: string) => void;
  onSearch: (e: React.FormEvent) => void;
  onNavigateUrl: (url: string) => void;
  theme: "dark" | "light";
  onToggleTheme: () => void;
  authUser: { login: string; avatar_url: string } | null;
  onLogout: () => void;
  onOpenGuide: () => void;
}) {
  const [branch, setBranch] = useState<string>(() => {
    if (typeof window === "undefined") return "main";
    return new URLSearchParams(window.location.search).get("ref") ?? "main";
  });
  const [sidebarTab, setSidebarTab] = useState<"files" | "branches">("files");
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const railTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const { codeTheme, setCodeTheme } = useCodeTheme(theme);
  const { fileState, fileLoading, fileError, handleFileSelect, clearSelection, retryFile } = useFileSelection(owner, repo, branch);

  useEffect(() => {
    handleFileSelect("README.md");
  }, [owner, repo, branch]);

  const toggleSidebar = useCallback(() => {
    setSidebarOpen((open) => !open);
  }, []);

  /**
   * The rail is a 20px sliver, so double-clicking it is the natural gesture:
   * open when hidden, close when shown. A browser fires two `click` events for
   * a double click, so both paths are funnelled into a single toggle — a plain
   * click toggles after a short pause, a second click inside that pause fires
   * the toggle immediately. Toggling twice instead would cancel itself out and
   * make a double click look like nothing happened.
   */
  const handleRailClick = useCallback(() => {
    if (railTimerRef.current !== null) {
      clearTimeout(railTimerRef.current);
      railTimerRef.current = null;
      toggleSidebar();
      return;
    }

    railTimerRef.current = setTimeout(() => {
      railTimerRef.current = null;
      toggleSidebar();
    }, 240);
  }, [toggleSidebar]);

  useEffect(() => {
    return () => {
      if (railTimerRef.current !== null) clearTimeout(railTimerRef.current);
    };
  }, []);

  const handleBranchChange = useCallback((ref: string) => {
    clearSelection();
    setBranch(ref);
    const url = new URL(window.location.href);
    url.searchParams.set("ref", ref);
    window.history.replaceState({}, "", url);
  }, [clearSelection]);

  // Pick up a branch from the URL when navigating between repositories.
  useEffect(() => {
    const ref = new URLSearchParams(window.location.search).get("ref");
    if (ref) {
      setBranch(ref);
    }
  }, [owner, repo]);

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
        onSearch={onSearch}
        theme={theme}
        onToggleTheme={onToggleTheme}
        ghUrl={ghUrl}
        authUser={authUser}
        onLogout={onLogout}
        onOpenGuide={onOpenGuide}
      >
        <button className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-accent text-accent-foreground ring-1 ring-accent-foreground/10">
          <Code weight="bold" className="w-3.5 h-3.5" />
          Code
        </button>
        <button
          onClick={() => onNavigateUrl(`${owner}/${repo}/pulls`)}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-muted-foreground/60 hover:text-muted-foreground hover:bg-muted transition-colors duration-300"
        >
          <GitPullRequest weight="bold" className="w-3.5 h-3.5" />
          Pull Requests
        </button>
        <button
          onClick={() => onNavigateUrl(`${owner}/${repo}/issues`)}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-muted-foreground/60 hover:text-muted-foreground hover:bg-muted transition-colors duration-300"
        >
          <ChatCircleText weight="bold" className="w-3.5 h-3.5" />
          Issues
        </button>
        <button
          onClick={() => onNavigateUrl(`${owner}/${repo}/network`)}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-muted-foreground/60 hover:text-muted-foreground hover:bg-muted transition-colors duration-300"
        >
          <GitBranch weight="bold" className="w-3.5 h-3.5" />
          Network
        </button>
      </AppShell>

      <main className="relative z-10 max-w-screen-2xl mx-auto px-6 py-8">
        <section className="animate-fade-up mb-8">
          {metaLoading && !repoMeta && !metaError && <SkeletonRepoHeader />}
          {metaError && repoMeta && (
            <InlineError
              message={`Couldn't refresh repository data — showing the cached version. (${metaError})`}
              className="rounded-[1.25rem] p-6"
            />
          )}
          {!repoMeta && !metaLoading && metaError && (
            <ApiErrorPage error={metaError} onRetry={metaRefetch} />
          )}
          {repoMeta && (
            <RepoHeader
              meta={repoMeta}
              onFileSelect={handleFileSelect}
              onRefresh={metaRefetch}
              refreshing={metaLoading}
              fromCache={metaFromCache}
              stale={metaStale}
              cachedAt={metaCachedAt}
            />
          )}
        </section>

        <section className="animate-fade-up mb-8 px-1" style={{ animationDelay: "0.05s", animationFillMode: "both" }}>
          <LatestCommitBar owner={owner} repo={repo} branch={branch} onNavigateCommit={handleNavigateCommit} />
        </section>

        <div className="flex gap-0 animate-fade-up" style={{ animationDelay: "0.1s", animationFillMode: "both" }}>
          <button
            onClick={handleRailClick}
            className="group shrink-0 w-5 flex items-center justify-center text-muted-foreground/30 hover:text-muted-foreground/60 transition-colors"
            title={sidebarOpen ? "Hide sidebar (click or double-click)" : "Show sidebar (click or double-click)"}
            aria-label={sidebarOpen ? "Hide sidebar" : "Show sidebar"}
            aria-expanded={sidebarOpen}
          >
            {sidebarOpen ? (
              <CaretLeft weight="bold" className="w-3.5 h-3.5" />
            ) : (
              <CaretRight weight="bold" className="w-3.5 h-3.5" />
            )}
          </button>
          <aside
            className="flex flex-col shrink-0 overflow-hidden transition-all duration-300 ease-[cubic-bezier(0.32,0.72,0,1)]"
            style={{ width: sidebarOpen ? 300 : 0, opacity: sidebarOpen ? 1 : 0 }}
          >
            {/* One container for the ref picker, the Files/Branches switch and
                the tree: the two halves used to sit in separate cards with a
                gap, which read as unrelated panels. */}
            <div className="flex flex-col flex-1 min-h-0 rounded-2xl bg-card ring-1 ring-border overflow-hidden">
              <div className="p-3 space-y-3 border-b border-border shrink-0">
                <BranchTagSelector
                  owner={owner}
                  repo={repo}
                  selectedRef={branch}
                  onSelect={handleBranchChange}
                />
                <div className="flex items-center gap-1 p-0.5 rounded-lg bg-secondary/60">
                  <button
                    onClick={() => setSidebarTab("files")}
                    className={`flex-1 px-2 py-1 rounded-md text-[10px] font-semibold uppercase tracking-[0.1em] transition-colors duration-300 ${
                      sidebarTab === "files"
                        ? "bg-card text-foreground/80 shadow-sm"
                        : "text-muted-foreground/50 hover:text-muted-foreground/80"
                    }`}
                  >
                    Files
                  </button>
                  <button
                    onClick={() => setSidebarTab("branches")}
                    className={`flex-1 px-2 py-1 rounded-md text-[10px] font-semibold uppercase tracking-[0.1em] transition-colors duration-300 ${
                      sidebarTab === "branches"
                        ? "bg-card text-foreground/80 shadow-sm"
                        : "text-muted-foreground/50 hover:text-muted-foreground/80"
                    }`}
                  >
                    Branches
                  </button>
                </div>
              </div>

              <div className="p-3 flex-1 min-h-0 flex flex-col">
                <ErrorBoundary
                  fallback={
                    <div className="p-4 text-center text-sm text-muted-foreground/60">
                      {sidebarTab === "files" ? "File tree" : "Branch tree"} failed to load.
                    </div>
                  }
                >
                  {sidebarTab === "files" ? (
                    <>
                      <div className="flex items-center justify-between mb-2 shrink-0">
                        <span className="text-[10px] uppercase tracking-[0.12em] font-semibold text-muted-foreground/50">
                          Files
                        </span>
                        <button
                          onClick={() => setSidebarOpen(false)}
                          className="flex items-center gap-1 text-[10px] text-muted-foreground/50 hover:text-muted-foreground transition-colors"
                          title="Hide file tree"
                        >
                          <SidebarSimple weight="bold" className="w-3 h-3" />
                          Hide
                        </button>
                      </div>
                      <FileTreePanel
                        owner={owner}
                        repo={repo}
                        branch={branch}
                        appTheme={theme}
                        onFileSelect={handleFileSelect}
                      />
                    </>
                  ) : (
                    <BranchTreeView
                      owner={owner}
                      repo={repo}
                      selectedBranch={branch}
                      onBranchSelect={(name) => {
                        handleBranchChange(name);
                        setSidebarTab("files");
                      }}
                    />
                  )}
                </ErrorBoundary>
              </div>
            </div>
          </aside>

          <div className="flex-1 min-w-0 flex flex-col gap-6 pl-3">
            <div className="min-h-[400px] min-w-0">
              {fileError ? (
                <ErrorBoundary>
                  <ApiErrorPage
                    error={fileError}
                    onRetry={retryFile}
                    onBack={clearSelection}
                  />
                </ErrorBoundary>
              ) : (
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
              )}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
