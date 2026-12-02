import { useState, useMemo, lazy, Suspense } from "react";
import { MultiFileDiff } from "@pierre/diffs/react";
import type { SelectedLineRange } from "@pierre/diffs";
import { Code } from "@phosphor-icons/react";
import { useDiffComments } from "./hooks/useDiffComments";
import { CommentAnnotationRenderer } from "./CommentComponents";
import { ViewerToolbar } from "./ViewerToolbar";
import { type ThemeId } from "./types";
import { ensurePatchHeaders } from "./utils";
import { SkeletonCode } from "../ui/Skeleton";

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
  /** Stretch the box to its parent's height instead of capping the diff. */
  fill?: boolean;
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
  fill = false,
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
    <div
      className={`rounded-xl bg-card ring-1 ring-border overflow-hidden ${
        fill ? "flex h-full flex-col" : ""
      }`}
    >
      <div className="flex items-center justify-between px-4 py-2 border-b border-border bg-secondary">
        <div className="flex items-center gap-2 text-xs text-muted-foreground/85 min-w-0">
          <Code weight="bold" className="w-3.5 h-3.5 shrink-0" />
          <span className="font-mono text-[11px] truncate">{displayName}</span>
        </div>
        {isPatchMode ? (
          <div className="flex items-center shrink-0">
            {/* Patch diffs are opened by the PR page, whose header used to own
                the theme/split/wrap controls. Keep them attached to the diff
                box instead of a page-level toolbar. */}
            <ViewerToolbar
              theme={theme}
              mode={mode}
              onThemeChange={onThemeChange}
              wrapEnabled={wrapEnabled}
              onWrapToggle={toggleWrap ?? (() => {})}
              showSplitToggle={!!externalOnSplitToggle}
              splitEnabled={diffStyle === "split"}
              onSplitToggle={externalOnSplitToggle}
            />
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
        className={`overflow-x-auto overflow-y-auto min-w-0 ${fill ? "flex-1 min-h-0" : ""}`}
        style={fill ? undefined : { maxHeight: "70vh" }}
        onScroll={onDiffScroll}
        onWheel={onDiffWheel}
      >
        {isPatchMode ? (
          <Suspense fallback={<SkeletonCode lines={12} />}>
            <PatchDiff
              patch={ensurePatchHeaders(patch!, displayName!)}
              options={{
                theme,
                themeType: mode,
                diffStyle: diffStyle as "split" | "unified",
                overflow: wrapEnabled ? "wrap" : "scroll",
                diffIndicators: "bars",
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
