import { useState, useEffect, useRef, useMemo, useCallback } from "react";
import { PatchDiff } from "@pierre/diffs/react";
import type { SelectedLineRange } from "@pierre/diffs";
import { useApi } from "../lib/useApi";
import { useCodeTheme } from "../lib/hooks/useCodeTheme";
import {
  GitPullRequest,
  GitMerge,
  ArrowLeft,
  CaretRight,
  File,
  FilePlus,
  FileMinus,
  FileDashed,
  Plus,
  Minus,
  ArrowElbowDownRight,
  MapPin,
} from "@phosphor-icons/react";
import type { ThemeId } from "../components/code/types";
import { useDiffComments } from "../components/code/hooks/useDiffComments";
import { CommentAnnotationRenderer } from "../components/code/CommentComponents";

interface PullFile {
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

interface PullData {
  number: number;
  title: string;
  body: string;
  state: string;
  draft: boolean;
  merged: boolean;
  comments: number;
  review_comments: number;
  commits: number;
  additions: number;
  deletions: number;
  changed_files: number;
  created_at: string;
  updated_at: string;
  html_url: string;
  user: { login: string; avatar_url: string } | null;
  head: { label: string; ref: string; sha: string };
  base: { label: string; ref: string; sha: string };
  labels: { name: string; color: string }[];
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

  const { data: pr, loading: prLoading, error: prError } = useApi<PullData>(pullUrl);
  const [files, setFiles] = useState<PullFile[]>([]);
  const [filesLoading, setFilesLoading] = useState(false);
  const [filesError, setFilesError] = useState<string | null>(null);
  const filesFetched = useRef(false);

  const { codeTheme, setCodeTheme } = useCodeTheme(appTheme);

  useEffect(() => {
    if (filesFetched.current) return;
    filesFetched.current = true;
    setFilesLoading(true);
    fetch(filesUrl)
      .then((r) => { if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.json(); })
      .then((data) => setFiles(data))
      .catch((e) => setFilesError(e.message))
      .finally(() => setFilesLoading(false));
  }, [filesUrl]);

  const isLoading = prLoading || filesLoading;
  const error = prError || filesError;

  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="sticky top-0 z-30 bg-background/80 backdrop-blur-md border-b border-border">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 py-3 flex items-center gap-4">
          <button
            onClick={onBack}
            className="flex items-center gap-1.5 text-sm text-muted-foreground/70 hover:text-foreground transition-colors shrink-0"
          >
            <ArrowLeft weight="bold" className="w-4 h-4" />
            <span className="hidden sm:inline">{owner}/{repo}</span>
          </button>
          <div className="h-4 w-px bg-border shrink-0" />
          <div className="flex items-center gap-2 min-w-0 flex-1">
            <GitPullRequest
              weight="bold"
              className={`w-4 h-4 shrink-0 ${
                pr?.merged ? "text-purple-400" : pr?.state === "closed" ? "text-red-400" : "text-emerald-400"
              }`}
            />
            <span className="font-semibold text-sm sm:text-base text-foreground truncate">
              {pr?.title ?? `${owner}/${repo}#${pullNumber}`}
            </span>
            {pr && (
              <span className="text-[11px] font-mono text-muted-foreground/60 shrink-0">
                #{pr.number}
              </span>
            )}
          </div>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 sm:px-6 py-6 space-y-6">
        {isLoading && <LoadingSkeleton />}
        {error && <ErrorBanner error={error} />}

        {pr && !isLoading && (
          <>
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
                <FileDiffSection
                  key={file.filename}
                  file={file}
                  mode={appTheme}
                  theme={codeTheme}
                  onThemeChange={setCodeTheme}
                />
              ))}
            </div>
          </>
        )}
      </main>
    </div>
  );
}

function PRHeader({ pr }: { pr: PullData }) {
  const statusColors: Record<string, string> = {
    open: "bg-emerald-400/10 text-emerald-400 border-emerald-400/20",
    closed: "bg-red-400/10 text-red-400 border-red-400/20",
    merged: "bg-purple-400/10 text-purple-400 border-purple-400/20",
  };

  return (
    <div className="rounded-xl bg-card ring-1 ring-border p-5 space-y-4">
      <div className="flex items-start justify-between gap-4">
        <div className="space-y-1 min-w-0">
          <h1 className="text-lg font-bold text-foreground leading-tight break-words">
            {pr.title}
          </h1>
          <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground/70">
            {pr.merged ? (
              <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full border text-[11px] ${statusColors.merged}`}>
                <GitMerge weight="bold" className="w-3 h-3" />
                Merged
              </span>
            ) : (
              <span
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full border text-[11px] ${
                  statusColors[pr.state] ?? statusColors.open
                }`}
              >
                <GitPullRequest weight="bold" className="w-3 h-3" />
                {pr.draft ? "Draft" : pr.state === "closed" ? "Closed" : "Open"}
              </span>
            )}
            {pr.user && (
              <>
                <span className="text-muted-foreground/40">by</span>
                <span className="inline-flex items-center gap-1.5">
                  <img
                    src={pr.user.avatar_url}
                    alt={pr.user.login}
                    className="w-4 h-4 rounded-full ring-1 ring-border"
                  />
                  {pr.user.login}
                </span>
              </>
            )}
            <span className="text-muted-foreground/40">·</span>
            <span>{formatDate(pr.created_at)}</span>
          </div>
        </div>
        <a
          href={pr.html_url}
          target="_blank"
          rel="noreferrer"
          className="shrink-0 text-[11px] text-muted-foreground/50 hover:text-muted-foreground transition-colors"
        >
          #{pr.number}
        </a>
      </div>

      <div className="flex flex-wrap items-center gap-3 text-xs">
        <div className="flex items-center gap-1.5 text-muted-foreground/70">
          <MapPin weight="bold" className="w-3 h-3" />
          <span className="font-mono text-[11px]">{pr.head.label}</span>
          <ArrowElbowDownRight className="w-3 h-3 text-muted-foreground/40" />
          <span className="font-mono text-[11px]">{pr.base.label}</span>
        </div>
        <span className="text-muted-foreground/30">|</span>
        <span className="flex items-center gap-1 text-emerald-400/70 tabular-nums">
          <Plus weight="bold" className="w-3 h-3" />{pr.additions}
        </span>
        <span className="flex items-center gap-1 text-red-400/60 tabular-nums">
          <Minus weight="bold" className="w-3 h-3" />{pr.deletions}
        </span>
        <span className="text-muted-foreground/30">|</span>
        <span className="text-muted-foreground/60 tabular-nums">{pr.commits} commits</span>
        <span className="text-muted-foreground/60 tabular-nums">{pr.comments} comments</span>
        {pr.review_comments > 0 && (
          <span className="text-muted-foreground/60 tabular-nums">{pr.review_comments} reviews</span>
        )}
      </div>

      {pr.labels.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {pr.labels.map((l) => (
            <span
              key={l.name}
              className="px-2 py-0.5 rounded-full text-[10px] font-medium border"
              style={{
                color: `#${l.color}`,
                borderColor: `#${l.color}50`,
                backgroundColor: `#${l.color}18`,
              }}
            >
              {l.name}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

function FileDiffSection({
  file,
  mode,
  theme,
  onThemeChange,
}: {
  file: PullFile;
  mode: "dark" | "light";
  theme: ThemeId;
  onThemeChange: (t: string) => void;
}) {
  const [collapsed, setCollapsed] = useState(false);

  const {
    pendingComment,
    lineAnnotations: getLineAnnotations,
    startComment,
    cancelComment,
    submitComment,
  } = useDiffComments();

  const annotations = useMemo(() => getLineAnnotations(), [getLineAnnotations]);

  const statusIcon = (s: string) => {
    switch (s) {
      case "added": return <FilePlus weight="bold" className="w-3.5 h-3.5 text-emerald-400/70" />;
      case "removed": return <FileMinus weight="bold" className="w-3.5 h-3.5 text-red-400/60" />;
      case "renamed": return <FileDashed weight="bold" className="w-3.5 h-3.5 text-amber-400/70" />;
      default: return <File weight="bold" className="w-3.5 h-3.5 text-muted-foreground/60" />;
    }
  };

  const statusLabel = (s: string) => {
    switch (s) {
      case "added": return "added";
      case "removed": return "removed";
      case "renamed": return "renamed";
      case "modified": return "modified";
      default: return s;
    }
  };

  const statusColor = (s: string) => {
    switch (s) {
      case "added": return "text-emerald-400/70";
      case "removed": return "text-red-400/60";
      case "renamed": return "text-amber-400/70";
      default: return "text-muted-foreground/60";
    }
  };

  return (
    <div className="rounded-xl bg-card ring-1 ring-border overflow-hidden">
      <button
        onClick={() => setCollapsed(!collapsed)}
        className="w-full flex items-center justify-between px-4 py-2.5 bg-secondary hover:bg-muted/50 transition-colors text-left"
      >
        <div className="flex items-center gap-2 min-w-0">
          <CaretRight
            weight="bold"
            className={`w-3 h-3 text-muted-foreground/50 shrink-0 transition-transform ${collapsed ? "" : "rotate-90"}`}
          />
          {statusIcon(file.status)}
          <span className="font-mono text-[11px] text-muted-foreground/85 truncate">{file.filename}</span>
          {file.previous_filename && (
            <span className="text-[10px] text-muted-foreground/50 font-mono truncate hidden sm:inline">
              ← {file.previous_filename}
            </span>
          )}
        </div>
        <div className="flex items-center gap-3 text-[10px] font-mono shrink-0 ml-2">
          <span className={statusColor(file.status)}>{statusLabel(file.status)}</span>
          {file.additions > 0 && (
            <span className="text-emerald-400/70 tabular-nums">+{file.additions}</span>
          )}
          {file.deletions > 0 && (
            <span className="text-red-400/60 tabular-nums">−{file.deletions}</span>
          )}
        </div>
      </button>

      {!collapsed && (
        <div className="border-t border-border">
          {file.patch ? (
            <div className="overflow-x-auto overflow-y-auto max-h-[600px] min-w-0">
              <PatchDiff
                patch={ensurePatchHeaders(file.patch, file.filename)}
                lineAnnotations={annotations}
                renderAnnotation={(annotation) => (
                  <CommentAnnotationRenderer
                    annotation={annotation}
                    pendingComment={pendingComment}
                    onSubmit={submitComment}
                    onCancel={cancelComment}
                  />
                )}
                options={{
                  theme,
                  themeType: mode,
                  diffStyle: "split",
                  overflow: "scroll",
                  diffIndicators: "bars",
                  lineDiffType: "word",
                  enableGutterUtility: true,
                  lineHoverHighlight: "line",
                  onGutterUtilityClick: (range: SelectedLineRange) => {
                    startComment(range.side ?? "additions", range.start);
                  },
                }}
              />
            </div>
          ) : (
            <div className="p-6 text-center text-muted-foreground/50 text-xs">
              Binary file — diff unavailable
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function ensurePatchHeaders(patch: string, filename: string): string {
  if (patch.startsWith("diff --git") || patch.startsWith("--- ")) return patch;
  return `--- a/${filename}\n+++ b/${filename}\n${patch}`;
}

function LoadingSkeleton() {
  return (
    <div className="space-y-4 animate-pulse">
      <div className="rounded-xl bg-card ring-1 ring-border p-5 space-y-3">
        <div className="h-5 bg-secondary rounded w-3/4" />
        <div className="h-3 bg-secondary rounded w-1/2" />
        <div className="h-3 bg-secondary rounded w-1/3" />
      </div>
      {Array.from({ length: 4 }).map((_, i) => (
        <div key={i} className="rounded-xl bg-card ring-1 ring-border p-4">
          <div className="h-3 bg-secondary rounded w-1/3 mb-3" />
          <div className="space-y-2">
            <div className="h-3 bg-secondary rounded w-full" />
            <div className="h-3 bg-secondary rounded w-5/6" />
            <div className="h-3 bg-secondary rounded w-2/3" />
          </div>
        </div>
      ))}
    </div>
  );
}

function ErrorBanner({ error }: { error: string }) {
  return (
    <div className="rounded-xl bg-red-400/[0.04] border border-red-400/10 p-4 text-sm text-red-400/80">
      {error}
    </div>
  );
}

function formatDate(dateStr: string): string {
  const d = new Date(dateStr);
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}
