import { useState, useMemo, useEffect } from "react";
import { createPortal } from "react-dom";
import { File } from "@pierre/diffs/react";
import { getFiletypeFromFileName } from "@pierre/diffs";
import type { FileContents } from "@pierre/diffs";
import { Code, Copy, Check } from "@phosphor-icons/react";
import { useCopyToClipboard } from "./hooks/useCopyToClipboard";
import { ViewerToolbar } from "./ViewerToolbar";
import { OpenInEditor } from "./OpenInEditor";
import { THEMES, type ThemeId, type CodeViewerProps } from "./types";
import { getLanguageLabel, getLanguageColor, formatFileSize } from "./utils";
import { setViewerExpanded, toggleViewerExpanded, useViewerExpanded } from "../../lib/viewerExpansion";

export { THEMES };
export type { ThemeId };

export function CodeViewer({
  content,
  filename,
  language: forcedLang,
  mode,
  theme,
  onThemeChange,
  owner,
  repo,
  filePath,
}: CodeViewerProps) {
  const { copied, copy } = useCopyToClipboard();
  const [wrapEnabled, setWrapEnabled] = useState(false);
  const expanded = useViewerExpanded();

  // `Esc` leaves reading mode. The listener runs on `document`, before the
  // keyboard runtime's window listener, and claims the event so an `Esc` that
  // collapses the viewer does not also pulse the chip.
  useEffect(() => {
    if (!expanded) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.preventDefault();
      setViewerExpanded(false);
    };
    document.addEventListener("keydown", onKeyDown);
    // The card is `fixed inset-0` with its own scroll container, so the page
    // underneath must stop scrolling — otherwise the wheel leaks past it.
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = previousOverflow;
      // Leaving the page (or the code viewer) must not open the next file, or
      // the markdown viewer, already expanded.
      setViewerExpanded(false);
    };
  }, [expanded]);

  const detectedLang = useMemo(
    () => forcedLang ?? getFiletypeFromFileName(filename),
    [filename, forcedLang],
  );
  const langLabel = getLanguageLabel(detectedLang);
  const langColor = getLanguageColor(detectedLang);

  const file = useMemo<FileContents>(
    () => ({
      name: filename,
      contents: content,
      ...(forcedLang ? { lang: forcedLang } : {}),
    }),
    [filename, content, forcedLang],
  );

  const fileSize = useMemo(() => {
    const bytes = new TextEncoder().encode(content).length;
    return formatFileSize(bytes);
  }, [content]);

  const lineCount = content.split("\n").length;

  const canOpenExternally = Boolean(owner && repo && (filePath || filename));

  const card = (
    <div
      data-viewer-frame
      className={
        expanded
          ? "fixed inset-0 z-50 flex flex-col bg-card"
          : "rounded-xl bg-card ring-1 ring-border overflow-hidden relative"
      }
    >
      <div className="flex items-center justify-between px-4 py-2 border-b border-border bg-secondary">
        <div className="flex items-center gap-2 text-xs text-muted-foreground/85 min-w-0">
          <Code weight="bold" className="w-3.5 h-3.5 shrink-0" />
          <span className="font-mono text-[11px] truncate">{filename}</span>
          <span
            className="text-[10px] px-1.5 py-0.5 rounded font-mono border shrink-0"
            style={{
              color: langColor,
              borderColor: `${langColor}40`,
              backgroundColor: `${langColor}14`,
            }}
          >
            {langLabel}
          </span>
          <span className="text-[10px] text-muted-foreground/65 font-mono shrink-0">{fileSize}</span>
          <span className="text-[10px] text-muted-foreground/65 font-mono shrink-0">
            {lineCount} {lineCount === 1 ? "line" : "lines"}
          </span>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <ViewerToolbar
            theme={theme}
            mode={mode}
            onThemeChange={onThemeChange}
            wrapEnabled={wrapEnabled}
            onWrapToggle={() => setWrapEnabled(!wrapEnabled)}
            expanded={expanded}
            onExpandToggle={toggleViewerExpanded}
          />
          {canOpenExternally && (
            <OpenInEditor
              owner={owner!}
              repo={repo!}
              filePath={filePath || filename}
            />
          )}
        </div>
      </div>
      <div
        className={
          expanded
            ? "flex-1 min-h-0 overflow-auto"
            : "overflow-x-auto overflow-y-auto max-h-[600px] min-w-0"
        }
      >
        <File
          file={file}
          options={{
            theme,
            themeType: mode,
            disableFileHeader: true,
            overflow: wrapEnabled ? "wrap" : "scroll",
          }}
        />
      </div>
      <button
        onClick={() => copy(content)}
        className="absolute bottom-3 right-3 z-10 p-1.5 rounded-md bg-card/80 ring-1 ring-border backdrop-blur-sm hover:bg-secondary transition-colors"
        title="Copy to clipboard"
      >
        {copied ? (
          <Check weight="bold" className="w-3.5 h-3.5 text-green-500" />
        ) : (
          <Copy className="w-3.5 h-3.5 text-muted-foreground/70" />
        )}
      </button>
    </div>
  );

  // `position: fixed` inside the animated page wrapper is contained by its
  // transform, so full-viewport mode has to leave that subtree entirely.
  return expanded ? createPortal(card, document.body) : card;
}
