import { useState, useMemo, lazy, Suspense } from "react";
import { MultiFileDiff } from "@pierre/diffs/react";
import type { SelectedLineRange } from "@pierre/diffs";
import { Code } from "@phosphor-icons/react";
import { useDiffComments } from "./hooks/useDiffComments";
import { CommentAnnotationRenderer } from "./CommentComponents";
import { ViewerToolbar } from "./ViewerToolbar";
import { THEMES, type ThemeId } from "./types";
import { ensurePatchHeaders } from "./utils";

const PatchDiff = lazy(() =>
  import("@pierre/diffs/react").then((m) => ({ default: m.PatchDiff })),
);

type DiffStyle = "split" | "unified";

interface DiffFileViewerProps {
  oldFile?: { name: string; contents: string };
  newFile?: { name: string; contents: string };
  patch?: string;
  filename?: string;
  mode: "dark" | "light";
  theme: ThemeId;
  onThemeChange: (theme: ThemeId) => void;
  wrapEnabled?: boolean;
  onWrapToggle?: () => void;
  splitEnabled?: boolean;
  onSplitToggle?: () => void;
  onDiffScroll?: (e: React.UIEvent<HTMLDivElement>) => void;
  onDiffWheel?: (e: React.WheelEvent<HTMLDivElement>) => void;
}

export function DiffFileViewer({
  oldFile,
  newFile,
  patch,
  filename,
  mode,
  theme,
  onThemeChange,
  wrapEnabled: externalWrapEnabled,
  onWrapToggle: externalOnWrapToggle,
  splitEnabled: externalSplitEnabled,
  onSplitToggle: externalOnSplitToggle,
  onDiffScroll,
  onDiffWheel,
}: DiffFileViewerProps) {
  const isPatchMode = !!patch;
  const displayName = isPatchMode ? filename : newFile?.name;

  const [internalDiffStyle, setInternalDiffStyle] = useState<DiffStyle>("split");
  const [internalWrapEnabled, setInternalWrapEnabled] = useState(false);

  const diffStyle = isPatchMode
    ? externalSplitEnabled ? "split" : "unified"
    : internalDiffStyle;
  const wrapEnabled = isPatchMode
    ? externalWrapEnabled ?? true
    : internalWrapEnabled;

  const toggleSplit = isPatchMode
    ? externalOnSplitToggle
    : () => setInternalDiffStyle(internalDiffStyle === "split" ? "unified" : "split");
  const toggleWrap = isPatchMode
    ? externalOnWrapToggle
    : () => setInternalWrapEnabled(!internalWrapEnabled);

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
          <span className="font-mono text-[11px] truncate">{displayName}</span>
        </div>
        {isPatchMode ? (
          <div className="flex items-center shrink-0">
            {toggleWrap && (
              <button
                onClick={toggleWrap}
                className={`px-1.5 py-0.5 rounded text-[10px] font-medium transition-colors ${
                  wrapEnabled ? "text-accent bg-accent/10" : "text-muted-foreground/50 hover:text-muted-foreground"
                }`}
                title={wrapEnabled ? "Disable wrap" : "Enable wrap"}
              >
                Wrap
              </button>
            )}
          </div>
        ) : (
          <div className="flex items-center shrink-0">
            <ViewerToolbar
              theme={theme}
              mode={mode}
              onThemeChange={onThemeChange}
              wrapEnabled={internalWrapEnabled}
              onWrapToggle={() => setInternalWrapEnabled(!internalWrapEnabled)}
              showSplitToggle
              splitEnabled={internalDiffStyle === "split"}
              onSplitToggle={() => setInternalDiffStyle(internalDiffStyle === "split" ? "unified" : "split")}
            />
          </div>
        )}
      </div>

      <div
        className="overflow-x-auto overflow-y-auto min-w-0"
        style={{ maxHeight: "70vh" }}
        onScroll={onDiffScroll}
        onWheel={onDiffWheel}
      >
        {isPatchMode ? (
          <Suspense
            fallback={
              <div className="p-8 space-y-3 animate-pulse">
                {Array.from({ length: 12 }).map((_, i) => (
                  <div
                    key={i}
                    className="h-3 bg-secondary rounded"
                    style={{ width: `${i % 4 === 0 ? 100 : i % 4 === 1 ? 75 : 50}%` }}
                  />
                ))}
              </div>
            }
          >
            <PatchDiff
              patch={ensurePatchHeaders(patch!, displayName!)}
              options={{
                theme,
                themeType: mode,
                diffStyle: diffStyle as "split" | "unified",
                overflow: wrapEnabled ? "wrap" : "scroll",
                diffIndicators: "fill",
                lineDiffType: "word",
                enableGutterUtility: false,
              }}
            />
          </Suspense>
        ) : oldFile && newFile ? (
          <>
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
                diffStyle: internalDiffStyle,
                overflow: internalWrapEnabled ? "wrap" : "scroll",
                diffIndicators: "bars",
                lineDiffType: "word",
                enableGutterUtility: true,
                lineHoverHighlight: "line",
                onGutterUtilityClick: (range: SelectedLineRange) => {
                  startComment(range.side ?? "additions", range.start);
                },
              }}
            />
          </>
        ) : null}
      </div>
    </div>
  );
}
