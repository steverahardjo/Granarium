import { useState, useEffect, useRef, useMemo, useCallback } from "react";
import { useApi } from "../lib/useApi";
import { cachedFetch } from "../lib/cachedFetch";
import { useCodeTheme } from "../lib/hooks/useCodeTheme";
import {
  GitPullRequest,
  ArrowLeft,
  Sidebar as SidebarIcon,
  CaretLeft,
  CaretRight,
  Sun,
  Moon,
} from "@phosphor-icons/react";
import { PRHeader } from "../components/pr/PRHeader";
import { FileDiffSection } from "../components/pr/FileDiffSection";
import { PullFileTree } from "../components/pr/PullFileTree";
import { ViewerToolbar } from "../components/code/ViewerToolbar";
import type { PullFile, PullData } from "../components/pr/types";
import { ErrorBoundary, ErrorPage } from "../components/ui/ErrorPage";
import { devtoolsClient } from "../devtools/eventClient";

export function PullRequestPage({
  owner,
  repo,
  pullNumber,
  theme: appTheme,
  onToggleTheme,
  onBack,
}: {
  owner: string;
  repo: string;
  pullNumber: number;
  theme: "dark" | "light";
  onToggleTheme: () => void;
  onBack: () => void;
}) {
  const pullUrl = `/api/github/${owner}/${repo}/pulls/${pullNumber}`;
  const filesUrl = `/api/github/${owner}/${repo}/pulls/${pullNumber}/files`;

  const { data: pr, loading: prLoading, error: prError, statusCode } = useApi<PullData>(pullUrl, { cache: "pulls" });
  const [files, setFiles] = useState<PullFile[]>([]);
  const [filesLoading, setFilesLoading] = useState(false);
  const [filesError, setFilesError] = useState<string | null>(null);
  const filesFetched = useRef(false);

  const { codeTheme, setCodeTheme } = useCodeTheme(appTheme);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [wrapEnabled, setWrapEnabled] = useState(true);
  const [selectedFilePath, setSelectedFilePath] = useState<string | null>(null);
  const fileRefs = useRef<Map<string, HTMLDivElement>>(new Map());

  useEffect(() => {
    if (filesFetched.current) return;
    filesFetched.current = true;
    setFilesLoading(true);
    cachedFetch<PullFile[]>(filesUrl, "pulls")
      .then(({ data }) => {
        setFiles(data);
        devtoolsClient.emit("pr-files", {
          owner,
          repo,
          count: data.length,
          additions: data.reduce((sum, f) => sum + (f.additions || 0), 0),
          deletions: data.reduce((sum, f) => sum + (f.deletions || 0), 0),
          filenames: data.map((f) => f.filename),
        });
      })
      .catch((e) => setFilesError(e.message))
      .finally(() => setFilesLoading(false));
  }, [filesUrl]);

  const isLoading = prLoading || filesLoading;
  const error = prError || filesError;

  const handleFileSelect = useCallback((path: string) => {
    setSelectedFilePath(path);
    const el = fileRefs.current.get(path);
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }, []);

  const setFileRef = useCallback((path: string) => (el: HTMLDivElement | null) => {
    if (el) fileRefs.current.set(path, el);
    else fileRefs.current.delete(path);
  }, []);

  if ((prError || (!prLoading && !pr)) && statusCode && statusCode !== 200) {
    return (
      <ErrorBoundary>
        <div className="min-h-screen bg-background flex flex-col">
          <header className="sticky top-0 z-30 bg-background/80 backdrop-blur-md border-b border-border">
            <div className="px-4 py-2 flex items-center gap-4">
              <button
                onClick={onBack}
                className="flex items-center gap-1.5 text-sm text-muted-foreground/70 hover:text-foreground transition-colors shrink-0"
              >
                <ArrowLeft weight="bold" className="w-4 h-4" />
                <span className="hidden sm:inline">{owner}/{repo}</span>
              </button>
            </div>
          </header>
          <ErrorPage
            variant={statusCode === 404 ? "not-found-pr" : "error"}
            detail={prError ?? undefined}
            onBack={onBack}
          />
        </div>
      </ErrorBoundary>
    );
  }

  return (
    <ErrorBoundary>
      <div className="h-screen bg-background text-foreground flex flex-col">
        <header className="sticky top-0 z-30 bg-background/80 backdrop-blur-md border-b border-border shrink-0">
          <div className="px-3 sm:px-5 py-2 flex items-center gap-3">
            <button
              onClick={onBack}
              className="flex items-center gap-1.5 text-sm text-muted-foreground/70 hover:text-foreground transition-colors shrink-0"
            >
              <ArrowLeft weight="bold" className="w-4 h-4" />
              <span className="hidden sm:inline">{owner}/{repo}</span>
            </button>
            <div className="h-4 w-px bg-border shrink-0" />

            <button
              onClick={() => setSidebarOpen(!sidebarOpen)}
              className="flex items-center gap-1 text-xs text-muted-foreground/60 hover:text-muted-foreground transition-colors shrink-0"
              title={sidebarOpen ? "Hide file tree" : "Show file tree"}
            >
              {sidebarOpen ? (
                <CaretLeft weight="bold" className="w-3.5 h-3.5" />
              ) : (
                <CaretRight weight="bold" className="w-3.5 h-3.5" />
              )}
              <span className="hidden sm:inline">{sidebarOpen ? "Hide tree" : "Show tree"}</span>
            </button>

            <div className="h-4 w-px bg-border shrink-0" />
            <div className="flex items-center gap-2 min-w-0 flex-1">
              <GitPullRequest
                weight="bold"
                className={`w-4 h-4 shrink-0 ${
                  pr?.merged ? "text-purple-400" : pr?.state === "closed" ? "text-red-400" : "text-emerald-400"
                }`}
              />
              <span className="font-semibold text-sm text-foreground truncate">
                {pr?.title ?? `${owner}/${repo}#${pullNumber}`}
              </span>
              {pr && (
                <span className="text-[11px] font-mono text-muted-foreground/60 shrink-0">
                  #{pr.number}
                </span>
              )}
            </div>

            <ViewerToolbar
              theme={codeTheme}
              mode={appTheme}
              onThemeChange={setCodeTheme}
              wrapEnabled={wrapEnabled}
              onWrapToggle={() => setWrapEnabled(!wrapEnabled)}
            />

            <div className="h-4 w-px bg-border shrink-0" />
            <button
              onClick={onToggleTheme}
              className="p-1.5 rounded-md text-muted-foreground/60 hover:text-muted-foreground hover:bg-muted transition-colors"
              title={appTheme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
            >
              {appTheme === "dark" ? (
                <Sun weight="bold" className="w-4 h-4" />
              ) : (
                <Moon weight="bold" className="w-4 h-4" />
              )}
            </button>
          </div>
        </header>

        {isLoading && (
          <div className="flex-1 flex items-center justify-center bg-background">
            <div className="space-y-4 animate-pulse w-full max-w-2xl px-8">
              <div className="h-8 bg-secondary rounded w-1/3 mb-6" />
              {Array.from({ length: 6 }).map((_, i) => (
                <div key={i} className="rounded-xl bg-card ring-1 ring-border p-5 space-y-3">
                  <div className="h-4 bg-secondary rounded w-1/2" />
                  <div className="h-3 bg-secondary rounded w-3/4" />
                  <div className="h-3 bg-secondary rounded w-2/3" />
                </div>
              ))}
            </div>
          </div>
        )}

        {error && !isLoading && (
          <div className="flex-1 flex items-center justify-center bg-background">
            <ErrorPage variant="error" detail={error} onBack={onBack} />
          </div>
        )}

        {pr && !isLoading && (
          <div className="flex-1 flex min-h-0">
            <aside
              className="border-r border-border bg-card/40 overflow-hidden flex flex-col transition-all duration-300 ease-[cubic-bezier(0.32,0.72,0,1)]"
              style={{ width: sidebarOpen ? 260 : 0, opacity: sidebarOpen ? 1 : 0 }}
            >
              <div className="sticky top-0 z-10 px-3 py-2 border-b border-border/60 bg-card/60 backdrop-blur-sm shrink-0">
                <h3 className="text-[10px] font-semibold text-muted-foreground/60 uppercase tracking-[0.12em]">
                  Files
                </h3>
                {files.length > 0 && (
                  <span className="text-[10px] text-muted-foreground/50 font-mono">
                    {files.length} · +{pr.additions}/−{pr.deletions}
                  </span>
                )}
              </div>
              <div className="flex-1 min-h-0">
                <ErrorBoundary
                  fallback={
                    <div className="p-4 text-center text-xs text-muted-foreground/60">
                      File tree failed to load.
                    </div>
                  }
                >
                  <PullFileTree
                    files={files}
                    loading={filesLoading}
                    onSelectFile={handleFileSelect}
                    appTheme={appTheme}
                  />
                </ErrorBoundary>
              </div>
            </aside>

            <main className="flex-1 min-w-0 overflow-y-auto bg-background">
              <div className="px-4 sm:px-8 py-6 space-y-6">
                <PRHeader pr={pr} />

                <div className="space-y-6">
                  <div className="flex items-center justify-between">
                    <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-[0.08em]">
                      Files changed
                      <span className="ml-2 text-muted-foreground/60 font-mono text-xs normal-case tracking-normal">
                        {pr.changed_files} files · +{pr.additions} −{pr.deletions}
                      </span>
                    </h2>
                  </div>

                  {files.length === 0 && !filesLoading && (
                    <div className="rounded-xl bg-card ring-1 ring-border p-8 text-center text-muted-foreground/60 text-sm">
                      No files to display
                    </div>
                  )}

                  {files.map((file) => (
                    <div
                      key={file.filename}
                      ref={setFileRef(file.filename)}
                      className={
                        selectedFilePath === file.filename
                          ? "ring-2 ring-accent/30 rounded-xl transition-all duration-300"
                          : "rounded-xl"
                      }
                    >
                      <FileDiffSection
                        file={file}
                        mode={appTheme}
                        theme={codeTheme}
                        onThemeChange={setCodeTheme}
                        wrapEnabled={wrapEnabled}
                      />
                    </div>
                  ))}
                </div>
              </div>
            </main>
          </div>
        )}
      </div>
    </ErrorBoundary>
  );
}
