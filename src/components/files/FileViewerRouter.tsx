import { lazy, Suspense } from "react";
import { ImageViewer } from "../files/ImageViewer";
import { AudioViewer } from "../files/AudioViewer";
import { TableRenderer } from "../files/TableRenderer";
import { SkeletonCode } from "../ui/Skeleton";
import type { FileState } from "../../lib/fileHandler";
import type { ThemeId } from "../code/types";

const CodeViewer = lazy(() =>
  import("../code/FileViewer").then((m) => ({ default: m.CodeViewer })),
);
const MarkdownViewer = lazy(() =>
  import("../markdown/MarkdownViewer").then((m) => ({ default: m.MarkdownViewer })),
);

export function FileViewerRouter({
  fileState,
  fileLoading,
  codeTheme,
  onCodeThemeChange,
  appTheme,
  owner,
  repo,
  filePath,
}: {
  fileState: FileState;
  fileLoading: boolean;
  codeTheme: ThemeId;
  onCodeThemeChange: (theme: ThemeId) => void;
  appTheme: "dark" | "light";
  owner?: string;
  repo?: string;
  /** Repo-relative path of the open file, for the "open in editor" link. */
  filePath?: string | null;
}) {
  const loadingFallback = <SkeletonCode lines={8} />;

  if (fileLoading) return loadingFallback;

  if (!fileState) {
    return (
      <div className="rounded-xl bg-card ring-1 ring-border p-12 flex items-center justify-center">
        <p className="text-muted-foreground/60 text-sm">
          Select a file from the tree to view its contents
        </p>
      </div>
    );
  }

  switch (fileState.mode) {
    case "code":
      return (
        <Suspense fallback={loadingFallback}>
          <CodeViewer
            content={fileState.content}
            filename={fileState.filename}
            mode={appTheme}
            theme={codeTheme}
            onThemeChange={onCodeThemeChange}
            owner={owner}
            repo={repo}
            filePath={filePath ?? undefined}
          />
        </Suspense>
      );

    case "markdown":
      return (
        <Suspense fallback={loadingFallback}>
          <MarkdownViewer
            content={fileState.content}
            filename={fileState.filename}
            owner={owner}
            repo={repo}
            filePath={filePath ?? undefined}
          />
        </Suspense>
      );

    case "pdf":
      return fileState.pdfUrl ? (
        <div className="rounded-xl bg-card ring-1 ring-border overflow-hidden">
          <div className="flex items-center gap-2 px-4 py-2 border-b border-border bg-secondary">
            <span className="text-xs text-muted-foreground/85 font-mono">{fileState.filename}</span>
            <a
              href={fileState.pdfUrl}
              target="_blank"
              rel="noreferrer"
              className="ml-auto text-xs text-muted-foreground/65 hover:text-muted-foreground transition-colors"
            >
              Open raw
            </a>
          </div>
          <iframe
            src={`https://docs.google.com/viewer?url=${encodeURIComponent(fileState.pdfUrl)}&embedded=true`}
            className="w-full border-none"
            style={{ height: "75vh" }}
            title={fileState.filename}
          />
        </div>
      ) : null;

    case "image":
      return fileState.rawUrl ? (
        <ImageViewer src={fileState.rawUrl} filename={fileState.filename} />
      ) : null;

    case "audio":
      return fileState.rawUrl ? (
        <AudioViewer src={fileState.rawUrl} filename={fileState.filename} />
      ) : null;

    case "table":
      return (
        <TableRenderer
          content={fileState.content}
          filename={fileState.filename}
        />
      );

    case "binary":
      return (
        <div className="rounded-xl bg-card ring-1 ring-border p-12 flex flex-col items-center justify-center gap-3">
          <span className="text-muted-foreground/60 text-sm">Binary file — cannot preview</span>
          <span className="text-muted-foreground/65 text-xs font-mono">{fileState.filename}</span>
        </div>
      );

    default:
      return null;
  }
}
