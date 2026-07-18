import { useState, useMemo, useCallback } from "react";
import { MultiFileDiff } from "@pierre/diffs/react";
import type { SelectedLineRange } from "@pierre/diffs";
import {
  Code,
  CaretDown,
  Palette,
  ArrowsOut,
  ArrowsIn,
  TextWrap,
  TextH,
} from "@phosphor-icons/react";
import { useDiffComments } from "./hooks/useDiffComments";
import { useClickOutside } from "./hooks/useClickOutside";
import { CommentAnnotationRenderer } from "./CommentComponents";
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
  const [themeOpen, setThemeOpen] = useState(false);
  const themeRef = useClickOutside(useCallback(() => setThemeOpen(false), []));

  const {
    comments,
    pendingComment,
    lineAnnotations: getLineAnnotations,
    startComment,
    cancelComment,
    submitComment,
  } = useDiffComments();

  const annotations = useMemo(
    () => getLineAnnotations(),
    [getLineAnnotations],
  );

  const currentTheme = THEMES.find((t) => t.id === theme) ?? THEMES[0];

  return (
    <div className="rounded-xl bg-card ring-1 ring-border overflow-hidden">
      <div className="flex items-center justify-between px-4 py-2 border-b border-border bg-secondary">
        <div className="flex items-center gap-2 text-xs text-muted-foreground/85">
          <Code weight="bold" className="w-3.5 h-3.5" />
          <span className="font-mono text-[11px]">{newFile.name}</span>
        </div>
        <div className="flex items-center gap-1">
          <button
            onClick={() => setDiffStyle(diffStyle === "split" ? "unified" : "split")}
            className="p-1.5 rounded text-muted-foreground/55 hover:text-muted-foreground/80 hover:bg-muted transition-colors"
            title={diffStyle === "split" ? "Switch to unified" : "Switch to split"}
          >
            {diffStyle === "split" ? (
              <ArrowsIn weight="bold" className="w-3.5 h-3.5" />
            ) : (
              <ArrowsOut weight="bold" className="w-3.5 h-3.5" />
            )}
          </button>
          <button
            onClick={() => setWrapEnabled(!wrapEnabled)}
            className={`p-1.5 rounded transition-colors ${
              wrapEnabled
                ? "text-foreground bg-muted"
                : "text-muted-foreground/55 hover:text-muted-foreground/80 hover:bg-muted"
            }`}
            title={wrapEnabled ? "Disable word wrap" : "Enable word wrap"}
          >
            {wrapEnabled ? (
              <TextWrap weight="bold" className="w-3.5 h-3.5" />
            ) : (
              <TextH weight="bold" className="w-3.5 h-3.5" />
            )}
          </button>
          <div ref={themeRef} className="relative">
            <button
              onClick={() => setThemeOpen(!themeOpen)}
              className="flex items-center gap-1 text-[10px] text-muted-foreground/55 hover:text-muted-foreground/80 transition-colors px-1.5 py-1 rounded"
            >
              <Palette className="w-3 h-3" />
              <span className="max-w-[80px] truncate hidden sm:inline">{currentTheme.label}</span>
              <CaretDown className={`w-2.5 h-2.5 transition-transform ${themeOpen ? "rotate-180" : ""}`} />
            </button>
            {themeOpen && (
              <div className="absolute right-0 top-full mt-1 z-50 min-w-[180px] rounded-lg bg-popover ring-1 ring-border shadow-lg py-1 max-h-[260px] overflow-y-auto">
                {THEMES.filter((t) => t.kind === mode).map((t) => (
                  <button
                    key={t.id}
                    onClick={() => { onThemeChange(t.id as ThemeId); setThemeOpen(false); }}
                    className={`w-full text-left px-3 py-1.5 text-[11px] transition-colors ${
                      theme === t.id
                        ? "text-foreground bg-muted"
                        : "text-muted-foreground/70 hover:bg-muted hover:text-foreground"
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
            )}
          </div>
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
