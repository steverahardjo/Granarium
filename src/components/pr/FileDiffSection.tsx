import { useState, useMemo } from "react";
import { PatchDiff } from "@pierre/diffs/react";
import type { SelectedLineRange } from "@pierre/diffs";
import { CaretRight, File, FilePlus, FileMinus, FileDashed } from "@phosphor-icons/react";
import type { ThemeId } from "../code/types";
import { useDiffComments } from "../code/hooks/useDiffComments";
import { CommentAnnotationRenderer } from "../code/CommentComponents";
import { ensurePatchHeaders } from "../code/utils";
import type { PullFile } from "./types";

function statusIcon(s: string) {
  switch (s) {
    case "added": return <FilePlus weight="bold" className="w-3.5 h-3.5 text-emerald-400/70" />;
    case "removed": return <FileMinus weight="bold" className="w-3.5 h-3.5 text-red-400/60" />;
    case "renamed": return <FileDashed weight="bold" className="w-3.5 h-3.5 text-amber-400/70" />;
    default: return <File weight="bold" className="w-3.5 h-3.5 text-muted-foreground/60" />;
  }
}

function statusLabel(s: string) {
  switch (s) {
    case "added": return "added";
    case "removed": return "removed";
    case "renamed": return "renamed";
    case "modified": return "modified";
    default: return s;
  }
}

function statusColor(s: string) {
  switch (s) {
    case "added": return "text-emerald-400/70";
    case "removed": return "text-red-400/60";
    case "renamed": return "text-amber-400/70";
    default: return "text-muted-foreground/60";
  }
}

export function FileDiffSection({
  file,
  mode,
  theme,
  onThemeChange,
  wrapEnabled,
}: {
  file: PullFile;
  mode: "dark" | "light";
  theme: ThemeId;
  onThemeChange: (t: string) => void;
  wrapEnabled?: boolean;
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
                  overflow: wrapEnabled ? "wrap" : "scroll",
                  diffIndicators: "fill",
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
