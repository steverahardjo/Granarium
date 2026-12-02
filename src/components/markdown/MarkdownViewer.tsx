import { useMemo } from "react";
import { Code, Copy, Check } from "@phosphor-icons/react";
import { useCopyToClipboard } from "../code/hooks/useCopyToClipboard";
import { formatFileSize } from "../code/utils";
import { MarkdownRenderer } from "./MarkdownRenderer";
import { OpenInEditor } from "../code/OpenInEditor";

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

  const fileSize = useMemo(() => {
    const bytes = new TextEncoder().encode(content).length;
    return formatFileSize(bytes);
  }, [content]);

  return (
    <div data-viewer-frame className="rounded-xl bg-card ring-1 ring-border overflow-hidden relative">
      <div className="flex items-center justify-between px-4 py-2 border-b border-border bg-secondary">
        <div className="flex items-center gap-2 text-xs text-muted-foreground/85 min-w-0">
          <Code weight="bold" className="w-3.5 h-3.5 shrink-0" />
          <span className="font-mono text-[11px] truncate">{filename}</span>
          <span className="text-[10px] px-1.5 py-0.5 rounded font-mono border shrink-0 text-foreground/70 border-border bg-background/50">
            Markdown
          </span>
          <span className="text-[10px] text-muted-foreground/65 font-mono shrink-0">{fileSize}</span>
        </div>
        {owner && repo && (
          <OpenInEditor owner={owner} repo={repo} filePath={filePath || filename} />
        )}
      </div>
      <div className="md-renderer p-6 overflow-y-auto max-h-[600px]">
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
}
