import { useMemo } from "react";
import { createPortal } from "react-dom";
import { Code, Copy, Check } from "@phosphor-icons/react";
import { useCopyToClipboard } from "../code/hooks/useCopyToClipboard";
import { formatFileSize } from "../code/utils";
import { MarkdownRenderer } from "./MarkdownRenderer";
import { OpenInEditor } from "../code/OpenInEditor";
import { ExpandToggle } from "../code/ViewerToolbar";
import { toggleViewerExpanded, useReadingMode } from "../../lib/viewerExpansion";

export function MarkdownViewer({
  content,
  filename,
  owner,
  repo,
  filePath,
}: {
  content: string;
  filename: string;
  owner?: string;
  repo?: string;
  filePath?: string;
}) {
  const { copied, copy } = useCopyToClipboard();
  // The same mode the code viewer uses: `e`, the button and `Esc` all land on
  // one flag, so a README and a `.ts` file are read the same way.
  const expanded = useReadingMode();

  const fileSize = useMemo(() => {
    const bytes = new TextEncoder().encode(content).length;
    return formatFileSize(bytes);
  }, [content]);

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
          <span className="text-[10px] px-1.5 py-0.5 rounded font-mono border shrink-0 text-foreground/70 border-border bg-background/50">
            Markdown
          </span>
          <span className="text-[10px] text-muted-foreground/65 font-mono shrink-0">{fileSize}</span>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <ExpandToggle expanded={expanded} onToggle={toggleViewerExpanded} />
          {owner && repo && (
            <OpenInEditor owner={owner} repo={repo} filePath={filePath || filename} />
          )}
        </div>
      </div>
      <div
        className={
          expanded
            ? "md-renderer p-6 flex-1 min-h-0 overflow-y-auto"
            : "md-renderer p-6 overflow-y-auto max-h-[600px]"
        }
      >
        <MarkdownRenderer content={content} />
      </div>
      <button
        onClick={() => copy(content)}
        className="absolute top-12 right-3 z-10 p-1.5 rounded-md bg-card/80 ring-1 ring-border backdrop-blur-sm hover:bg-secondary transition-colors"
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

  // Same reason as the code viewer: `position: fixed` inside the animated page
  // wrapper is contained by its transform, so full-viewport mode has to leave
  // that subtree.
  return expanded ? createPortal(card, document.body) : card;
}
