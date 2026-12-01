import { useState, useEffect, useRef, useMemo, useCallback } from "react";
import { useApi } from "../lib/useApi";
import { cachedFetch } from "../lib/cachedFetch";
import { useCodeTheme } from "../lib/hooks/useCodeTheme";
import {
  GitPullRequest,
  ArrowLeft,
  CaretLeft,
  CaretRight,
} from "@phosphor-icons/react";
import { PRHeader } from "../components/pr/PRHeader";
import { PullFileTree } from "../components/pr/PullFileTree";
import { DiffFileViewer } from "../components/code/DiffFileViewer";
import { ViewerToolbar } from "../components/code/ViewerToolbar";
import type { PullFile, PullData, PullFilesPage } from "../components/pr/types";
import { ErrorBoundary, ApiErrorPage } from "../components/ui/ErrorPage";
import { ThemeToggle } from "../components/ui/ThemeToggle";
import { SkeletonCode } from "../components/ui/Skeleton";

function formatElapsed(seconds: number): string {
  if (seconds < 60) return `${seconds}s`;
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m}m ${s}s`;
}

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

  const { data: pr, loading: prLoading, error: prError, statusCode, refetch: refetchPr } = useApi<PullData>(pullUrl, { cache: "pulls" });
  const [files, setFiles] = useState<PullFile[]>([]);
  const [filesLoading, setFilesLoading] = useState(true);
  const [filesComplete, setFilesComplete] = useState(false);
  const [filesCapped, setFilesCapped] = useState(false);
  const [filesError, setFilesError] = useState<string | null>(null);
  const [filesAttempt, setFilesAttempt] = useState(0);

  const { codeTheme, setCodeTheme } = useCodeTheme(appTheme);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [wrapEnabled, setWrapEnabled] = useState(true);
  const [splitMode, setSplitMode] = useState(true);
  const [activeFile, setActiveFile] = useState<string | null>(null);

  const [elapsed, setElapsed] = useState(0);

  const scrollTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isTransitioning = useRef(false);

  useEffect(() => {
    const controller = new AbortController();
    let cancelled = false;

    setFiles([]);
    setFilesError(null);
    setFilesLoading(true);
    setFilesComplete(false);
    setFilesCapped(false);
    setActiveFile(null);
    setElapsed(0);
    const timer = setInterval(() => setElapsed((s) => s + 1), 1000);

    (async () => {
      let page = 1;
      // Only a loop that ran to its natural end (last page, or the API's file
      // cap) is complete; a failure halfway leaves a partial, retryable list.
      let complete = false;

      try {
        // Page 1 answers almost every pull request and is rendered as soon as it
        // lands; extra pages stream in behind it while the first diff is read.
        for (;;) {
          const { data } = await cachedFetch<PullFilesPage>(
            `${filesUrl}?page=${page}`,
            "pulls",
            { signal: controller.signal },
          );
          if (cancelled) return;

          if (data.files.length > 0) {
            setFiles((prev) => {
              const seen = new Set(prev.map((f) => f.filename));
              const added = data.files.filter((f) => !seen.has(f.filename));
              return added.length > 0 ? [...prev, ...added] : prev;
            });
            // Select the first file once; never steal the selection on later pages.
            setActiveFile((current) => current ?? data.files[0]?.filename ?? null);
          }

          if (data.capped) {
            setFilesCapped(true);
            complete = true;
            break;
          }

          if (!data.hasMore || data.nextPage === null) {
            complete = true;
            break;
          }
          page = data.nextPage;
        }
      } catch (e: any) {
        if (!cancelled && e.name !== "AbortError") setFilesError(e.message);
      } finally {
        clearInterval(timer);
        if (!cancelled) {
          setFilesLoading(false);
          setFilesComplete(complete);
        }
      }
    })();

    return () => {
      cancelled = true;
      controller.abort();
      clearInterval(timer);
    };
  }, [filesUrl, filesAttempt]);

  const handleFileSelect = useCallback((path: string) => {
    setActiveFile(path);
  }, []);

  const activeFileData = useMemo(
    () => files.find((f) => f.filename === activeFile) ?? null,
    [files, activeFile],
  );

  const activeFileIdx = useMemo(
    () => files.findIndex((f) => f.filename === activeFile),
    [files, activeFile],
  );

  const navigateFile = useCallback((delta: 1 | -1) => {
    const newIdx = activeFileIdx + delta;
    if (newIdx >= 0 && newIdx < files.length) {
      setActiveFile(files[newIdx]!.filename);
    }
  }, [activeFileIdx, files]);

  const goToPrev = useCallback(() => navigateFile(-1), [navigateFile]);
  const goToNext = useCallback(() => navigateFile(1), [navigateFile]);

  const handleDiffScroll = useCallback((e: React.UIEvent<HTMLDivElement>) => {
    const el = e.currentTarget;
    if (!el || isTransitioning.current) return;
    const { scrollTop, scrollHeight, clientHeight } = el;
    if (scrollTop + clientHeight >= scrollHeight - 20) {
      if (scrollTimeoutRef.current) clearTimeout(scrollTimeoutRef.current);
      scrollTimeoutRef.current = setTimeout(() => {
        if (activeFileIdx < files.length - 1) {
          isTransitioning.current = true;
          setActiveFile(files[activeFileIdx + 1]!.filename);
        }
      }, 400);
    }
  }, [activeFileIdx, files]);

  const handleDiffWheel = useCallback((e: React.WheelEvent<HTMLDivElement>) => {
    const el = e.currentTarget;
    if (!el || isTransitioning.current) return;
    if (el.scrollTop <= 0 && e.deltaY < 0 && activeFileIdx > 0) {
      isTransitioning.current = true;
      setActiveFile(files[activeFileIdx - 1]!.filename);
    }
  }, [activeFileIdx, files]);

  useEffect(() => {
    isTransitioning.current = false;
    if (scrollTimeoutRef.current) {
      clearTimeout(scrollTimeoutRef.current);
      scrollTimeoutRef.current = null;
    }
  }, [activeFile]);

  // `filesLoading` keeps running while later pages stream in, but only the
  // absence of any file should block the first diff from rendering.
  const filesInitialLoading = filesLoading && files.length === 0;
  const isLoading = prLoading || filesInitialLoading;
  const error = prError || (files.length === 0 ? filesError : null);
  // A failure after page 1: keep the diffs that did arrive and offer a retry
  // instead of replacing the whole page with an error screen.
  const filesPartialError = files.length > 0 ? filesError : null;
  const filesStreaming = filesLoading && files.length > 0;
  const totalFiles = pr?.changed_files ?? 0;

  const retryAll = useCallback(() => {
    setFilesError(null);
    setFilesAttempt((a) => a + 1);
    refetchPr();
  }, [refetchPr]);

  if (prError || (!prLoading && !pr && statusCode !== null)) {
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
          <ApiErrorPage
            error={prError ?? `Pull request #${pullNumber} not found in ${owner}/${repo}`}
            statusCode={statusCode}
            onRetry={retryAll}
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

            {isLoading && (
              <span className="text-[10px] font-mono text-muted-foreground/50 bg-muted/50 px-2 py-0.5 rounded-full shrink-0">
                {formatElapsed(elapsed)}
              </span>
            )}

            <ViewerToolbar
              theme={codeTheme}
              mode={appTheme}
              onThemeChange={setCodeTheme}
              wrapEnabled={wrapEnabled}
              onWrapToggle={() => setWrapEnabled(!wrapEnabled)}
              showSplitToggle
              splitEnabled={splitMode}
              onSplitToggle={() => setSplitMode(!splitMode)}
            />

            <div className="h-4 w-px bg-border shrink-0" />
            <ThemeToggle
              theme={appTheme}
              onToggle={onToggleTheme}
              className="p-1.5 rounded-md text-muted-foreground/60 hover:bg-muted"
            />
          </div>
        </header>

        {error && !isLoading && (
          <div className="flex-1 flex items-center justify-center bg-background">
            <ApiErrorPage error={error} statusCode={statusCode} onRetry={retryAll} onBack={onBack} />
          </div>
        )}

        {!error && (
          <div className="flex-1 flex min-h-0">
            <aside
              className="border-r border-border bg-card/40 overflow-hidden flex flex-col transition-all duration-300 ease-[cubic-bezier(0.32,0.72,0,1)]"
              style={{ width: sidebarOpen ? 260 : 0, opacity: sidebarOpen ? 1 : 0 }}
            >
              <div className="sticky top-0 z-10 px-3 py-2 border-b border-border/60 bg-card/60 backdrop-blur-sm shrink-0">
                <h3 className="text-[10px] font-semibold text-muted-foreground/60 uppercase tracking-[0.12em]">
                  Files
                </h3>
                {files.length > 0 && pr && (
                  <span className="text-[10px] text-muted-foreground/50 font-mono">
                    {files.length}
                    {totalFiles > files.length ? `/${totalFiles}` : ""}{" "}
                    · +{pr.additions.toLocaleString()} −{pr.deletions.toLocaleString()}
                  </span>
                )}
                {filesStreaming && (
                  <span className="mt-1 flex items-center gap-1.5 text-[10px] text-muted-foreground/40 font-mono">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400/70 animate-pulse" />
                    loading more
                  </span>
                )}
                {filesCapped && filesComplete && totalFiles > files.length && (
                  <span className="mt-1 block text-[10px] text-muted-foreground/40 font-mono">
                    API caps this list at {files.length}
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
                    loading={filesInitialLoading}
                    onSelectFile={handleFileSelect}
                    appTheme={appTheme}
                  />
                </ErrorBoundary>
              </div>
            </aside>

            <div className="flex-1 flex flex-col min-w-0 min-h-0">
              <div className="sticky top-0 z-10 bg-background/80 backdrop-blur-md px-4 sm:px-8 py-3 border-b border-border/40 flex items-center justify-between shrink-0">
                <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-[0.08em]">
                  Files changed
                  {pr && (
                    <span className="ml-2 text-muted-foreground/60 font-mono text-xs normal-case tracking-normal">
                      {pr.changed_files} files · +{pr.additions?.toLocaleString()} −{pr.deletions?.toLocaleString()}
                    </span>
                  )}
                </h2>

                <div className="flex items-center gap-1">
                  <button
                    onClick={goToPrev}
                    disabled={activeFileIdx <= 0}
                    className="p-1 rounded text-muted-foreground/50 hover:text-muted-foreground hover:bg-muted transition-colors disabled:opacity-30 disabled:cursor-default"
                    title="Previous file"
                  >
                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M5 15l7-7 7 7" />
                    </svg>
                  </button>
                  <span className="text-[10px] text-muted-foreground/50 font-mono tabular-nums px-1">
                    {activeFileIdx >= 0 ? activeFileIdx + 1 : 0}/{files.length}
                  </span>
                  <button
                    onClick={goToNext}
                    disabled={activeFileIdx >= files.length - 1}
                    className="p-1 rounded text-muted-foreground/50 hover:text-muted-foreground hover:bg-muted transition-colors disabled:opacity-30 disabled:cursor-default"
                    title="Next file"
                  >
                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
                    </svg>
                  </button>
                </div>
              </div>

              <div className="flex-1 overflow-y-auto bg-background">
                <div className="px-4 sm:px-8 py-6 space-y-6">
                  {filesPartialError && (
                    <div className="rounded-xl bg-card ring-1 ring-border px-4 py-3 flex items-center justify-between gap-4">
                      <p className="text-xs text-muted-foreground/70">
                        Loaded {files.length}
                        {totalFiles > files.length ? ` of ${totalFiles}` : ""} files — {filesPartialError}
                      </p>
                      <button
                        onClick={retryAll}
                        className="shrink-0 text-xs font-medium text-emerald-400 hover:text-emerald-300 transition-colors"
                      >
                        Retry
                      </button>
                    </div>
                  )}
                  {pr ? (
                    <PRHeader pr={pr} />
                  ) : isLoading ? (
                    <div className="rounded-xl bg-card ring-1 ring-border p-6 space-y-3 animate-pulse">
                      <div className="h-4 bg-secondary rounded w-1/3" />
                      <div className="h-3 bg-secondary rounded w-2/3" />
                      <div className="h-3 bg-secondary rounded w-full" />
                      <div className="h-3 bg-secondary rounded w-1/2" />
                    </div>
                  ) : null}

                  {isLoading && <SkeletonCode lines={12} />}

                  {!isLoading && files.length === 0 && filesComplete && (
                    <div className="rounded-xl bg-card ring-1 ring-border p-8 text-center text-muted-foreground/60 text-sm">
                      No files to display
                    </div>
                  )}

                  {!isLoading && activeFileData && activeFileData.patch && (
                    <div className="min-h-0">
                      <DiffFileViewer
                        key={activeFileData.filename}
                        patch={activeFileData.patch}
                        filename={activeFileData.filename}
                        mode={appTheme}
                        theme={codeTheme}
                        onThemeChange={setCodeTheme}
                        wrapEnabled={wrapEnabled}
                        onWrapToggle={() => setWrapEnabled(!wrapEnabled)}
                        splitEnabled={splitMode}
                        onSplitToggle={() => setSplitMode(!splitMode)}
                        onDiffScroll={handleDiffScroll}
                        onDiffWheel={handleDiffWheel}
                      />
                    </div>
                  )}

                  {!isLoading && activeFileData && !activeFileData.patch && (
                    <div className="rounded-xl bg-card ring-1 ring-border p-6 text-center text-muted-foreground/50 text-xs">
                      {activeFileData.status === "removed"
                        ? "File removed — no diff available"
                        : "Binary file — diff unavailable"}
                    </div>
                  )}

                  {!isLoading && !activeFileData && files.length > 0 && (
                    <div className="rounded-xl bg-card ring-1 ring-border p-8 flex items-center justify-center">
                      <p className="text-muted-foreground/50 text-sm">Select a file from the tree</p>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </ErrorBoundary>
  );
}
