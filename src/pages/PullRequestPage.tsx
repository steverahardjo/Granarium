import { useState, useEffect, useRef } from "react";
import { useApi } from "../lib/useApi";
import { cachedFetch } from "../lib/cachedFetch";
import { useCodeTheme } from "../lib/hooks/useCodeTheme";
import { GitPullRequest, ArrowLeft } from "@phosphor-icons/react";
import { PRHeader } from "../components/pr/PRHeader";
import { FileDiffSection } from "../components/pr/FileDiffSection";
import type { PullFile, PullData } from "../components/pr/types";
import { LoadingSkeleton, ErrorBanner } from "../components/ui/LoadingSkeleton";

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

  const { data: pr, loading: prLoading, error: prError } = useApi<PullData>(pullUrl, { cache: "pulls" });
  const [files, setFiles] = useState<PullFile[]>([]);
  const [filesLoading, setFilesLoading] = useState(false);
  const [filesError, setFilesError] = useState<string | null>(null);
  const filesFetched = useRef(false);

  const { codeTheme, setCodeTheme } = useCodeTheme(appTheme);

  useEffect(() => {
    if (filesFetched.current) return;
    filesFetched.current = true;
    setFilesLoading(true);
    cachedFetch<PullFile[]>(filesUrl, "pulls")
      .then(({ data }) => setFiles(data))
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
