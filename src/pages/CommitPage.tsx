import { useState, useEffect, useCallback, useMemo } from "react";
import { PatchDiff } from "@pierre/diffs/react";
import { CodeViewer } from "../components/code/FileViewer";
import { ViewerToolbar } from "../components/code/ViewerToolbar";
import { useApi } from "../lib/useApi";
import { useCodeTheme } from "../lib/hooks/useCodeTheme";
import {
  GitCommit,
  ArrowLeft,
  CaretRight,
  File,
  FilePlus,
  FileMinus,
  FileDashed,
} from "@phosphor-icons/react";

interface CommitFile {
  filename: string;
  status: string;
  additions: number;
  deletions: number;
  changes: number;
  patch: string | null;
  previous_filename: string | null;
  raw_url: string;
  blob_url: string;
}

interface CommitData {
  sha: string;
  message: string;
  author: { name?: string; email?: string; date?: string } | null;
  committer: {
    name?: string; email?: string; date?: string;
    avatar_url?: string; login?: string;
  } | null;
  stats: { additions: number; deletions: number; total: number } | null;
  files: CommitFile[];
  parents: { sha: string; html_url?: string }[];
  html_url: string;
}

interface TreeNode {
  name: string;
  path: string;
  isDir: boolean;
  children: TreeNode[];
  file?: CommitFile;
}

function buildFileTree(files: CommitFile[]): TreeNode[] {
  const root: TreeNode[] = [];
  for (const file of files) {
    const parts = file.filename.split("/");
    let current = root;
    for (let i = 0; i < parts.length; i++) {
      const name = parts[i]!;
      const isLast = i === parts.length - 1;
      let node = current.find((n) => n.name === name);
      if (!node) {
        node = {
          name,
          path: parts.slice(0, i + 1).join("/"),
          isDir: !isLast,
          children: [],
          file: isLast ? file : undefined,
        };
        current.push(node);
      }
      current = node.children;
    }
  }
  return sortTree(root);
}

function sortTree(nodes: TreeNode[]): TreeNode[] {
  return nodes
    .map((n) => ({ ...n, children: sortTree(n.children) }))
    .sort((a, b) => {
      if (a.isDir !== b.isDir) return a.isDir ? -1 : 1;
      return a.name.localeCompare(b.name);
    });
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
  const { data: commit, loading, error } = useApi<CommitData>(commitUrl);

  const { codeTheme, setCodeTheme } = useCodeTheme(appTheme);
  const [selectedFile, setSelectedFile] = useState<string | null>(null);
  const [wrapEnabled, setWrapEnabled] = useState(true);
  const [viewMode, setViewMode] = useState<"diff" | "single">("diff");
  const [fileContents, setFileContents] = useState<Map<string, string>>(new Map());
  const [contentLoading, setContentLoading] = useState(false);
  const [expandedDirs, setExpandedDirs] = useState<Set<string>>(new Set([""]));

  const fileTree = useMemo(
    () => (commit?.files ? buildFileTree(commit.files) : []),
    [commit?.files],
  );

  const selected = useMemo(
    () => commit?.files?.find((f) => f.filename === selectedFile) ?? null,
    [commit?.files, selectedFile],
  );

  const fileContent = selectedFile ? fileContents.get(selectedFile) ?? null : null;

  const toggleDir = useCallback((path: string) => {
    setExpandedDirs((prev) => {
      const next = new Set(prev);
      if (next.has(path)) next.delete(path);
      else next.add(path);
      return next;
    });
  }, []);

  useEffect(() => {
    if (!selectedFile) return;
    if (fileContents.has(selectedFile)) return;
    let cancelled = false;
    setContentLoading(true);
    fetch(`/api/github/${owner}/${repo}/blob/${sha}/${selectedFile}`)
      .then((r) => { if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.json(); })
      .then((d) => {
        if (!cancelled) {
          setFileContents((prev) => {
            const next = new Map(prev);
            next.set(selectedFile, d.content ?? "");
            return next;
          });
        }
      })
      .catch(() => {})
      .finally(() => { if (!cancelled) setContentLoading(false); });
    return () => { cancelled = true; };
  }, [selectedFile, sha, owner, repo, fileContents]);

  return (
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
        <aside className="w-[220px] shrink-0 border-r border-border bg-card/40 overflow-y-auto">
          <div className="sticky top-0 z-10 px-3 py-2 border-b border-border/60 bg-card/60 backdrop-blur-sm">
            <h3 className="text-[10px] font-semibold text-muted-foreground/60 uppercase tracking-[0.12em]">
              Files
            </h3>
            {commit && (
              <span className="text-[10px] text-muted-foreground/50 font-mono">
                {commit.files.length} · +{commit.stats?.additions ?? 0}/−{commit.stats?.deletions ?? 0}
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

          <TreeNodes
            nodes={fileTree}
            expandedDirs={expandedDirs}
            onToggleDir={toggleDir}
            selectedFile={selectedFile}
            onSelectFile={setSelectedFile}
          />
        </aside>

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
                <CodeViewer
                  content={fileContent}
                  filename={selectedFile}
                  mode={appTheme}
                  theme={codeTheme}
                  onThemeChange={setCodeTheme}
                />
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
  );
}

function TreeNodes({
  nodes,
  expandedDirs,
  onToggleDir,
  selectedFile,
  onSelectFile,
  depth = 0,
}: {
  nodes: TreeNode[];
  expandedDirs: Set<string>;
  onToggleDir: (path: string) => void;
  selectedFile: string | null;
  onSelectFile: (path: string) => void;
  depth?: number;
}) {
  return (
    <>
      {nodes.map((node) => (
        <div key={node.path}>
          {node.isDir ? (
            <>
              <button
                onClick={() => onToggleDir(node.path)}
                className="w-full flex items-center gap-1 px-2 py-1 text-left hover:bg-muted/30 transition-colors"
                style={{ paddingLeft: `${8 + depth * 12}px` }}
              >
                <CaretRight
                  weight="bold"
                  className={`w-3 h-3 text-muted-foreground/40 shrink-0 transition-transform ${
                    expandedDirs.has(node.path) ? "rotate-90" : ""
                  }`}
                />
                <span className="text-[11px] text-muted-foreground/65 font-medium truncate">
                  {node.name}
                </span>
              </button>
              {expandedDirs.has(node.path) && (
                <TreeNodes
                  nodes={node.children}
                  expandedDirs={expandedDirs}
                  onToggleDir={onToggleDir}
                  selectedFile={selectedFile}
                  onSelectFile={onSelectFile}
                  depth={depth + 1}
                />
              )}
            </>
          ) : (
            <button
              onClick={() => onSelectFile(node.path)}
              className={`w-full flex items-center gap-1 px-2 py-1 text-left transition-colors ${
                selectedFile === node.path
                  ? "bg-accent/15 text-foreground"
                  : "hover:bg-muted/30 text-muted-foreground/65"
              }`}
              style={{ paddingLeft: `${8 + depth * 12}px` }}
            >
              {node.file && statusIcon(node.file.status)}
              <span className="text-[11px] truncate">{node.name}</span>
              {node.file && (
                <span className="ml-auto text-[9px] font-mono text-muted-foreground/50 tabular-nums shrink-0">
                  {node.file.additions > 0 && (
                    <span className="text-emerald-400/70">+{node.file.additions}</span>
                  )}
                  {node.file.deletions > 0 && (
                    <span className="text-red-400/60 ml-1">−{node.file.deletions}</span>
                  )}
                </span>
              )}
            </button>
          )}
        </div>
      ))}
    </>
  );
}

function statusIcon(s: string) {
  switch (s) {
    case "added": return <FilePlus weight="bold" className="w-3 h-3 text-emerald-400/70 shrink-0" />;
    case "removed": return <FileMinus weight="bold" className="w-3 h-3 text-red-400/60 shrink-0" />;
    case "renamed": return <FileDashed weight="bold" className="w-3 h-3 text-amber-400/70 shrink-0" />;
    default: return <File weight="bold" className="w-3 h-3 text-muted-foreground/60 shrink-0" />;
  }
}

function ensurePatchHeaders(patch: string, filename: string): string {
  if (patch.startsWith("diff --git") || patch.startsWith("--- ")) return patch;
  return `--- a/${filename}\n+++ b/${filename}\n${patch}`;
}
