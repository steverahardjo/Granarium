import { useState, useMemo, useCallback } from "react";
import { MultiFileDiff } from "@pierre/diffs/react";
import type { SelectedLineRange } from "@pierre/diffs";
import { Code } from "@phosphor-icons/react";
import { useDiffComments } from "./hooks/useDiffComments";
import { CommentAnnotationRenderer } from "./CommentComponents";
import { ViewerToolbar } from "./ViewerToolbar";
import { THEMES, type ThemeId } from "./types";

type DiffStyle = "split" | "unified";

interface DiffFileViewerProps {
  oldFile: { name: string; contents: string };
  newFile: { name: string; contents: string };
  mode: "dark" | "light";
  theme: ThemeId;
  onThemeChange: (theme: ThemeId) => void;
}

export function DiffFileViewer({
  oldFile,
  newFile,
  mode,
  theme,
  onThemeChange,
}: DiffFileViewerProps) {
  const [diffStyle, setDiffStyle] = useState<DiffStyle>("split");
  const [wrapEnabled, setWrapEnabled] = useState(false);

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
      <div className="flex items-center justify-between px-4 py-2 border-b border-border bg-secondary">
        <div className="flex items-center gap-2 text-xs text-muted-foreground/85 min-w-0">
          <Code weight="bold" className="w-3.5 h-3.5 shrink-0" />
          <span className="font-mono text-[11px] truncate">{newFile.name}</span>
        </div>
        <div className="flex items-center shrink-0">
          <ViewerToolbar
            theme={theme}
            mode={mode}
            onThemeChange={onThemeChange}
            wrapEnabled={wrapEnabled}
            onWrapToggle={() => setWrapEnabled(!wrapEnabled)}
            showSplitToggle
            splitEnabled={diffStyle === "split"}
            onSplitToggle={() => setDiffStyle(diffStyle === "split" ? "unified" : "split")}
          />
        </div>
      </div>

      <div className="overflow-x-auto overflow-y-auto max-h-[600px] min-w-0">
        <MultiFileDiff
          oldFile={oldFile}
          newFile={newFile}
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
            diffStyle,
            overflow: wrapEnabled ? "wrap" : "scroll",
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
    </div>
  );
}
