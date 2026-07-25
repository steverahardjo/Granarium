import { useState, useEffect, useCallback, useMemo, useRef } from "react";
import { PatchDiff } from "@pierre/diffs/react";
import { CodeViewer } from "../components/code/FileViewer";
import { ViewerToolbar } from "../components/code/ViewerToolbar";
import { FileTree, useFileTree } from "@pierre/trees/react";
import { prepareFileTreeInput } from "@pierre/trees";
import type { FileTreeRowDecorationContext } from "@pierre/trees";
import { useApi } from "../lib/useApi";
import { cachedFetch } from "../lib/cachedFetch";
import { useCodeTheme } from "../lib/hooks/useCodeTheme";
import { ensurePatchHeaders } from "../components/code/utils";
import { GitCommit, ArrowLeft } from "@phosphor-icons/react";
import { MarkdownRenderer } from "../components/markdown/MarkdownRenderer";
import { ErrorBoundary, ErrorPage } from "../components/ui/ErrorPage";
import type { CommitFile, CommitData } from "./types/commit";

const GIT_STATUS_MAP: Record<string, "added" | "deleted" | "renamed" | "modified"> = {
  added: "added",
  removed: "deleted",
  renamed: "renamed",
  modified: "modified",
};

const TREE_STYLE_DARK = {
  colorScheme: "dark",
  "--trees-bg-override": "oklch(20.5% 0 0)",
  "--trees-fg-override": "oklch(98.5% 0 0)",
  "--trees-fg-muted-override": "oklch(75% 0 0)",
  "--trees-bg-muted-override": "oklch(26.9% 0 0)",
  "--trees-search-fg-override": "oklch(85% 0 0)",
  "--trees-search-bg-override": "oklch(20% 0 0)",
  "--trees-border-color-override": "oklch(100% 0 0 / 0.12)",
  "--trees-selected-fg-override": "oklch(97% 0.04 250)",
  "--trees-selected-bg-override": "oklch(35% 0.08 250)",
  "--trees-selected-border-color-override": "oklch(65% 0.2 250)",
  "--trees-selected-focused-border-color-override": "oklch(75% 0.2 250)",
  "--trees-focus-ring-color-override": "oklch(70% 0.15 250)",
  "--trees-font-family-override": "var(--font-sans, inherit)",
  "--trees-font-size-override": "12px",
  "--trees-density-override": "0.92",
  "--trees-item-margin-x-override": "4px",
  "--trees-padding-inline-override": "8px",
} as React.CSSProperties;

const TREE_STYLE_LIGHT = {
  colorScheme: "light",
  "--trees-bg-override": "oklch(98.5% 0 0)",
  "--trees-fg-override": "oklch(0% 0 0)",
  "--trees-fg-muted-override": "oklch(25% 0 0)",
  "--trees-bg-muted-override": "oklch(96% 0 0)",
  "--trees-search-fg-override": "oklch(5% 0 0)",
  "--trees-search-bg-override": "oklch(100% 0 0)",
  "--trees-border-color-override": "oklch(92% 0 0)",
  "--trees-selected-fg-override": "oklch(0% 0 0)",
  "--trees-selected-bg-override": "oklch(92% 0.06 250)",
  "--trees-selected-border-color-override": "oklch(65% 0.15 250)",
  "--trees-selected-focused-border-color-override": "oklch(55% 0.2 250)",
  "--trees-focus-ring-color-override": "oklch(50% 0.15 250)",
  "--trees-font-family-override": "var(--font-sans, inherit)",
  "--trees-font-size-override": "12px",
  "--trees-density-override": "0.92",
  "--trees-item-margin-x-override": "4px",
  "--trees-padding-inline-override": "8px",
} as React.CSSProperties;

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
  const paths = useMemo(() => commit?.files?.map((f) => f.filename) ?? [], [commit?.files]);

  const preparedInput = useMemo(
    () => (paths.length > 0 ? prepareFileTreeInput(paths, { sort: "default" }) : undefined),
    [paths],
  );

  const gitStatus = useMemo(
    () =>
      commit?.files
        ?.map((f) => {
          const status = GIT_STATUS_MAP[f.status];
          return status ? { path: f.filename, status } : null;
        })
        .filter(Boolean) as { path: string; status: "added" | "deleted" | "renamed" | "modified" }[] | undefined,
    [commit?.files],
  );

  const filesRef = useRef(commit?.files ?? []);
  filesRef.current = commit?.files ?? [];

  const rowDecoration = useCallback((ctx: FileTreeRowDecorationContext) => {
    const file = filesRef.current.find((f) => f.filename === ctx.item.path);
    if (!file) return null;
    const parts: string[] = [];
    if (file.additions > 0) parts.push(`+${file.additions}`);
    if (file.deletions > 0) parts.push(`\u2212${file.deletions}`);
    return parts.length ? { text: parts.join(" ") } : null;
  }, []);

  const handleSelectionChange = useCallback(
    (selected: readonly string[]) => {
      if (selected.length > 0) onSelectFile(selected[0]!);
    },
    [onSelectFile],
  );

  const treeStyle = appTheme === "dark" ? TREE_STYLE_DARK : TREE_STYLE_LIGHT;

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
            {commit.files.length} · +{commit.stats?.additions ?? 0}/\u2212{commit.stats?.deletions ?? 0}
          </span>
        )}
      </div>

      {loading && (
        <div className="p-3 space-y-1.5 animate-pulse">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="h-3 bg-secondary rounded" style={{ width: `${60 + (i % 4) * 15}%` }} />
          ))}
        </div>
      )}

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
  onBack,
}: {
  owner: string;
  repo: string;
  sha: string;
  theme: "dark" | "light";
  onBack: () => void;
}) {
  const commitUrl = `/api/github/${owner}/${repo}/commits/${sha}`;
  const { data: commit, loading, error: commitError, statusCode } = useApi<CommitData>(commitUrl, { cache: "commit_detail" });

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

  if (commitError || (!loading && !commit && statusCode && statusCode !== 200)) {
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
          <ErrorPage
            variant={statusCode === 404 ? "not-found-commit" : "error"}
            detail={commitError ?? undefined}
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
                  />
                )
              ) : contentLoading ? (
                <div className="p-6 space-y-2 animate-pulse">
                  {Array.from({ length: 12 }).map((_, i) => (
                    <div key={i} className="h-3 bg-secondary rounded" style={{ width: `${70 + (i % 3) * 20}%` }} />
                  ))}
                </div>
              ) : viewMode === "diff" && !selected?.patch ? (
                <div className="p-8 text-center text-muted-foreground/50 text-sm">
                  Binary file — diff unavailable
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
