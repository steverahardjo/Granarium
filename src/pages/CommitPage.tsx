import { useState, useEffect, useMemo, useRef } from "react";
import { PatchDiff } from "@pierre/diffs/react";
import { CodeViewer } from "../components/code/FileViewer";
import { ViewerToolbar } from "../components/code/ViewerToolbar";
import { FileTree, useFileTree } from "@pierre/trees/react";
import { prepareFileTreeInput } from "@pierre/trees";
import { useApi } from "../lib/useApi";
import { cachedFetch } from "../lib/cachedFetch";
import { useCodeTheme } from "../lib/hooks/useCodeTheme";
import { ensurePatchHeaders } from "../components/code/utils";
import { GitCommit, ArrowLeft } from "@phosphor-icons/react";
import { MarkdownRenderer } from "../components/markdown/MarkdownRenderer";
import { ErrorBoundary, ApiErrorPage } from "../components/ui/ErrorPage";
import { InlineError } from "../components/ui/InlineError";
import { errorSummary } from "../lib/apiError";
import { ThemeToggle } from "../components/ui/ThemeToggle";
import { SkeletonCode } from "../components/ui/Skeleton";
import { TreeLoadingSkeleton } from "../components/files/TreeLoadingSkeleton";
import { getTreeStyle } from "../lib/treeStyles";
import {
  filesToPaths,
  filesToGitStatus,
  createDiffRowDecoration,
  createSelectionHandler,
  type FileLike,
} from "../lib/treeUtils";
import type { CommitData } from "./types/commit";

function CommitTreeSidebar({
  commit,
  loading,
  onSelectFile,
  appTheme,
}: {
  commit: CommitData | null;
  loading: boolean;
  onSelectFile: (path: string) => void;
  appTheme: "dark" | "light";
}) {
  const files: FileLike[] = commit?.files ?? [];
  const paths = useMemo(() => filesToPaths(files), [files]);

  const preparedInput = useMemo(
    () => (paths.length > 0 ? prepareFileTreeInput(paths, { sort: "default" }) : undefined),
    [paths],
  );

  const gitStatus = useMemo(() => filesToGitStatus(files), [files]);

  const filesRef = useRef(files);
  filesRef.current = files;
  const rowDecoration = useMemo(() => createDiffRowDecoration(filesRef), [filesRef]);
  const handleSelectionChange = useMemo(() => createSelectionHandler(onSelectFile), [onSelectFile]);

  const treeStyle = getTreeStyle(appTheme);

  const { model } = useFileTree({
    paths: [],
    renderRowDecoration: rowDecoration,
    onSelectionChange: handleSelectionChange,
  });

  useEffect(() => {
    if (preparedInput) {
      model.resetPaths({ preparedInput });
    }
  }, [model, preparedInput]);

  useEffect(() => {
    model.setGitStatus(gitStatus);
  }, [model, gitStatus]);

  return (
    <aside className="w-[220px] shrink-0 border-r border-border bg-card/40 overflow-hidden flex flex-col">
      <div className="sticky top-0 z-10 px-3 py-2 border-b border-border/60 bg-card/60 backdrop-blur-sm shrink-0">
        <h3 className="text-[10px] font-semibold text-muted-foreground/60 uppercase tracking-[0.12em]">
          Files
        </h3>
        {commit && (
          <span className="text-[10px] text-muted-foreground/50 font-mono">
            {`${commit.files.length} · +${commit.stats?.additions ?? 0} \u2212${commit.stats?.deletions ?? 0}`}
          </span>
        )}
      </div>

      {loading && <TreeLoadingSkeleton rows={8} />}

      <div className="flex-1 min-h-0">
        <FileTree model={model} className="h-full" style={treeStyle} />
      </div>
    </aside>
  );
}

export function CommitPage({
  owner,
  repo,
  sha,
  theme: appTheme,
  onToggleTheme,
  onBack,
}: {
  owner: string;
  repo: string;
  sha: string;
  theme: "dark" | "light";
  onToggleTheme: () => void;
  onBack: () => void;
}) {
  const commitUrl = `/api/github/${owner}/${repo}/commits/${sha}`;
  const { data: commit, loading, error: commitError, statusCode, refetch: refetchCommit } = useApi<CommitData>(commitUrl, { cache: "commit_detail" });

  const { codeTheme, setCodeTheme } = useCodeTheme(appTheme);
  const [selectedFile, setSelectedFile] = useState<string | null>(null);
  const [wrapEnabled, setWrapEnabled] = useState(true);
  const [viewMode, setViewMode] = useState<"diff" | "single">("diff");
  const [fileContents, setFileContents] = useState<Map<string, string>>(new Map());
  const [contentLoading, setContentLoading] = useState(false);
  const [contentError, setContentError] = useState<string | null>(null);

  const selected = useMemo(
    () => commit?.files?.find((f) => f.filename === selectedFile) ?? null,
    [commit?.files, selectedFile],
  );

  const fileContent = selectedFile ? fileContents.get(selectedFile) ?? null : null;

  // Arriving from a commit link with nothing selected left the whole diff pane
  // showing "Select a file from the tree". Land on the first changed file.
  useEffect(() => {
    if (selectedFile) return;
    const firstFile = commit?.files?.[0]?.filename;
    if (firstFile) setSelectedFile(firstFile);
  }, [commit, selectedFile]);

  useEffect(() => {
    if (!selectedFile) return;
    if (fileContents.has(selectedFile)) return;
    let cancelled = false;
    setContentLoading(true);
    setContentError(null);
    cachedFetch<{ type: string; content: string; name: string; encoding: string }>(
      `/api/github/${owner}/${repo}/blob/${sha}/${selectedFile}`,
      "blob",
    )
      .then(({ data }) => {
        if (!cancelled) {
          setFileContents((prev) => {
            const next = new Map(prev);
            next.set(selectedFile, data.content ?? "");
            return next;
          });
        }
      })
      .catch((e) => { if (!cancelled) setContentError(e.message); })
      .finally(() => { if (!cancelled) setContentLoading(false); });
    return () => { cancelled = true; };
  }, [selectedFile, sha, owner, repo, fileContents]);

  const isMarkdownFile = selectedFile?.toLowerCase().endsWith(".md") ?? false;

  if (commitError || (!loading && !commit && statusCode !== null)) {
    return (
      <ErrorBoundary>
        <div className="min-h-screen bg-background flex flex-col">
          <header className="sticky top-0 z-30 bg-background/80 backdrop-blur-md border-b border-border shrink-0">
            <div className="px-3 sm:px-5 py-2 flex items-center gap-3">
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
            error={commitError ?? `Commit ${sha.slice(0, 7)} not found in ${owner}/${repo}`}
            statusCode={statusCode}
            onRetry={refetchCommit}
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
          <div className="flex items-center gap-2 min-w-0 flex-1">
            <GitCommit weight="bold" className="w-4 h-4 text-muted-foreground/70 shrink-0" />
            <span className="font-semibold text-sm text-foreground truncate">
              {commit?.message?.split("\n")[0] ?? sha.slice(0, 7)}
            </span>
            <span className="text-[10px] font-mono text-muted-foreground/50 shrink-0">
              {sha.slice(0, 7)}
            </span>
          </div>
          <ViewerToolbar
            theme={codeTheme}
            mode={appTheme}
            onThemeChange={setCodeTheme}
            wrapEnabled={wrapEnabled}
            onWrapToggle={() => setWrapEnabled(!wrapEnabled)}
            showViewModeToggle
            viewMode={viewMode}
            onViewModeToggle={() => setViewMode(viewMode === "diff" ? "single" : "diff")}
          />

          <div className="h-4 w-px bg-border shrink-0" />
          <ThemeToggle
            theme={appTheme}
            onToggle={onToggleTheme}
            className="p-1.5 rounded-md text-muted-foreground/60 hover:bg-muted"
          />
        </div>
      </header>

      <div className="flex-1 flex min-h-0">
        <CommitTreeSidebar
          commit={commit}
          loading={loading}
          onSelectFile={setSelectedFile}
          appTheme={appTheme}
        />

        <main className="flex-1 min-w-0 overflow-hidden flex flex-col bg-background">
          {selectedFile ? (
            <div className="flex-1 overflow-y-auto">
              {viewMode === "diff" && selected?.patch ? (
                <PatchDiff
                  patch={ensurePatchHeaders(selected.patch, selected.filename)}
                  options={{
                    theme: codeTheme,
                    themeType: appTheme,
                    diffStyle: "split",
                    overflow: wrapEnabled ? "wrap" : "scroll",
                    diffIndicators: "bars",
                    lineDiffType: "word",
                  }}
                />
              ) : viewMode === "single" && fileContent ? (
                isMarkdownFile ? (
                  <div className="md-renderer rounded-xl bg-card ring-1 ring-border p-6 m-4">
                    <MarkdownRenderer content={fileContent} />
                  </div>
                ) : (
                  <CodeViewer
                    content={fileContent}
                    filename={selectedFile}
                    mode={appTheme}
                    theme={codeTheme}
                    onThemeChange={setCodeTheme}
                    owner={owner}
                    repo={repo}
                    filePath={selectedFile}
                  />
                )
              ) : contentLoading ? (
                <SkeletonCode lines={12} />
              ) : viewMode === "diff" && !selected?.patch ? (
                <div className="p-8 text-center text-muted-foreground/50 text-sm">
                  Binary file — diff unavailable
                </div>
              ) : contentError ? (
                <div className="p-8 flex items-center justify-center">
                  <InlineError message={errorSummary(contentError)} className="max-w-md text-center" />
                </div>
              ) : (
                <div className="p-8 text-center text-muted-foreground/50 text-sm">
                  Could not load file content
                </div>
              )}
            </div>
          ) : (
            <div className="flex-1 flex items-center justify-center">
              <div className="text-center space-y-2">
                <GitCommit weight="bold" className="w-6 h-6 text-muted-foreground/30 mx-auto" />
                <p className="text-muted-foreground/50 text-sm">
                  Select a file from the tree
                </p>
              </div>
            </div>
          )}
        </main>
      </div>
    </div>
    </ErrorBoundary>
  );
}
