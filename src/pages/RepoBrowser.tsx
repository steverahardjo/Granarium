import { useState, useCallback, useRef, useEffect } from "react";
import { RepoHeader } from "../components/repo/RepoHeader";
import { LatestCommitBar } from "../components/commits/CommitList";
import { BranchTagSelector } from "../components/repo/BranchTagSelector";
import { FileTreePanel } from "../components/files/FileTreePanel";
import { CodeViewer, THEMES } from "../components/code/FileViewer";
import { MarkdownRenderer } from "../components/markdown/MarkdownRenderer";
import { AppShell } from "../components/layout/AppShell";
import { getFileViewMode, type FileState } from "../lib/fileHandler";

export function RepoBrowser({
  owner,
  repo,
  repoMeta,
  metaLoading,
  metaError,
  input,
  onInputChange,
  onSearch,
  onNavigateRepo,
  theme,
  onToggleTheme,
}: {
  owner: string;
  repo: string;
  repoMeta: any;
  metaLoading: boolean;
  metaError: string | null;
  input: string;
  onInputChange: (value: string) => void;
  onSearch: (e: React.FormEvent) => void;
  onNavigateRepo: (owner: string, repo: string) => void;
  theme: "dark" | "light";
  onToggleTheme: () => void;
}) {
  const [branch, setBranch] = useState<string>("main");
  const [selectedFile, setSelectedFile] = useState<string | null>(null);
  const [fileState, setFileState] = useState<FileState>(null);
  const [fileLoading, setFileLoading] = useState(false);
  const [darkTheme, setDarkTheme] = useState<string>("github-dark-default");
  const [lightTheme, setLightTheme] = useState<string>("github-light-default");
  const codeTheme = theme === "dark" ? darkTheme : lightTheme;
  const fileAbortRef = useRef<AbortController | null>(null);

  const handleCodeThemeChange = useCallback((newTheme: string) => {
    const info = THEMES.find((t) => t.id === newTheme);
    if (info?.kind === "dark") setDarkTheme(newTheme);
    else setLightTheme(newTheme);
  }, []);

  const [readmeContent, setReadmeContent] = useState<string | null>(null);
  const [readmeLoading, setReadmeLoading] = useState(true);
  const readmeAbortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    readmeAbortRef.current?.abort();
    const controller = new AbortController();
    readmeAbortRef.current = controller;
    setReadmeLoading(true);
    setReadmeContent(null);

    const b = branch ?? "main";
    fetch(`/api/github/${owner}/${repo}/blob/${b}/README.md`, { signal: controller.signal })
      .then((r) => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        return r.json();
      })
      .then((d) => {
        if (!controller.signal.aborted) {
          setReadmeContent(d.content ?? "");
          setReadmeLoading(false);
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) setReadmeLoading(false);
      });
    return () => controller.abort();
  }, [owner, repo, branch]);

  const handleFileSelect = useCallback(async (path: string) => {
    fileAbortRef.current?.abort();
    const controller = new AbortController();
    fileAbortRef.current = controller;
    setSelectedFile(path);

    const viewMode = getFileViewMode(path, owner, repo, branch);

    if (viewMode.mode === "pdf") {
      setFileState({ content: "", filename: viewMode.filename, mode: "pdf", pdfUrl: viewMode.url });
      return;
    }

    if (viewMode.mode === "binary") {
      setFileState({ content: "", filename: viewMode.filename, mode: "binary" });
      return;
    }

    setFileLoading(true);
    try {
      const res = await fetch(`/api/github/${owner}/${repo}/blob/${branch}/${path}`, {
        signal: controller.signal,
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      if (controller.signal.aborted) return;
      if (data.type === "file" && data.content) {
        setFileState({
          content: data.content,
          filename: data.name ?? viewMode.filename,
          mode: "code",
        });
      } else {
        setFileState(null);
      }
    } catch (e: any) {
      if (e.name !== "AbortError") {
        setFileState(null);
        setSelectedFile(null);
      }
    } finally {
      if (!controller.signal.aborted) setFileLoading(false);
    }
  }, [owner, repo, branch]);

  const handleBranchChange = useCallback((ref: string) => {
    fileAbortRef.current?.abort();
    setBranch(ref);
    setFileState(null);
    setFileLoading(false);
  }, []);

  useEffect(() => {
    if (!selectedFile || !branch) return;
    const controller = new AbortController();
    fileAbortRef.current?.abort();
    fileAbortRef.current = controller;

    setFileLoading(true);
    setFileState(null);

    fetch(`/api/github/${owner}/${repo}/blob/${branch}/${selectedFile}`, {
      signal: controller.signal,
    })
      .then((r) => { if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.json(); })
      .then((data) => {
        if (controller.signal.aborted) return;
        if (data.type === "file" && data.content) {
          setFileState({
            content: data.content,
            filename: data.name ?? selectedFile.split("/").pop() ?? selectedFile,
            mode: "code",
          });
        }
        setFileLoading(false);
      })
      .catch((e) => {
        if (!controller.signal.aborted && e.name !== "AbortError") {
          setFileState(null);
          setSelectedFile(null);
          setFileLoading(false);
        }
      });

    return () => controller.abort();
  }, [owner, repo, branch, selectedFile]);

  const ghUrl = repoMeta?.html_url ?? `https://github.com/${owner}/${repo}`;

  return (
    <div className={`min-h-screen bg-background ${theme}`}>
      <div className="fluid-mesh-bg" />

      <AppShell
        input={input}
        onInputChange={onInputChange}
        onSearch={(e) => {
          e.preventDefault();
          const trimmed = input.trim();
          if (!trimmed) return;
          const parts = trimmed.split("/");
          if (parts.length >= 2) {
            onNavigateRepo(parts[0]!, parts.slice(1).join("/"));
          }
        }}
        theme={theme}
        onToggleTheme={onToggleTheme}
        ghUrl={ghUrl}
      />

      <main className="relative z-10 max-w-screen-2xl mx-auto px-6 py-8">
        <section className="animate-fade-up mb-8">
          {metaLoading && (
            <div className="rounded-[1.25rem] bg-card p-8 animate-pulse">
              <div className="h-8 bg-secondary rounded w-1/3 mb-4" />
              <div className="h-4 bg-secondary rounded w-2/3 mb-6" />
              <div className="flex gap-6">
                <div className="h-4 bg-secondary rounded w-20" />
                <div className="h-4 bg-secondary rounded w-20" />
                <div className="h-4 bg-secondary rounded w-20" />
              </div>
            </div>
          )}
          {metaError && (
            <div className="rounded-[1.25rem] bg-red-400/[0.03] border border-red-400/10 p-6 text-red-400/70 text-sm">
              Failed to load repository: {metaError}
            </div>
          )}
          {repoMeta && <RepoHeader meta={repoMeta} onFileSelect={handleFileSelect} />}
        </section>

        <section className="animate-fade-up mb-8 px-1" style={{ animationDelay: "0.05s", animationFillMode: "both" }}>
          <LatestCommitBar owner={owner} repo={repo} branch={branch} />
        </section>

        {!readmeLoading && readmeContent && (
          <section className="animate-fade-up mb-8" style={{ animationDelay: "0.07s", animationFillMode: "both" }}>
            <MarkdownRenderer content={readmeContent} />
          </section>
        )}

        <div className="grid grid-cols-[300px_1fr] gap-8 animate-fade-up" style={{ animationDelay: "0.1s", animationFillMode: "both" }}>
          <aside className="flex flex-col gap-4">
            <div className="rounded-2xl bg-card ring-1 ring-border p-[1px]">
              <div className="rounded-[calc(1rem-1px)] bg-card p-3">
                <BranchTagSelector
                  owner={owner}
                  repo={repo}
                  selectedRef={branch}
                  onSelect={handleBranchChange}
                />
              </div>
            </div>

            <div className="rounded-2xl bg-card ring-1 ring-border p-[1px] flex-1 min-h-0">
              <div className="rounded-[calc(1rem-1px)] bg-card p-3 h-full flex flex-col min-h-0">
                <FileTreePanel
                  owner={owner}
                  repo={repo}
                  branch={branch}
                  onFileSelect={handleFileSelect}
                />
              </div>
            </div>
          </aside>

          <div className="flex flex-col gap-6">
            <div className="min-h-[400px]">
              {fileLoading && (
                <div className="rounded-xl bg-card ring-1 ring-border p-8 animate-pulse space-y-3">
                  <div className="h-4 bg-secondary rounded w-1/3" />
                  {Array.from({ length: 8 }).map((_, i) => (
                    <div key={i} className="h-3 bg-secondary rounded" style={{ width: `${50 + (i % 5) * 10}%` }} />
                  ))}
                </div>
              )}
              {!fileLoading && fileState?.mode === "code" && (
                <CodeViewer content={fileState.content} filename={fileState.filename} mode={theme} theme={codeTheme} onThemeChange={handleCodeThemeChange} />
              )}
              {!fileLoading && fileState?.mode === "pdf" && fileState.pdfUrl && (
                <div className="rounded-xl bg-card ring-1 ring-border overflow-hidden h-full min-h-[500px]">
                  <div className="flex items-center gap-2 px-4 py-2 border-b border-border bg-secondary">
                    <span className="text-xs text-muted-foreground/85 font-mono">{fileState.filename}</span>
                    <a
                      href={fileState.pdfUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="ml-auto text-xs text-muted-foreground/65 hover:text-muted-foreground transition-colors"
                    >
                      Open in new tab
                    </a>
                  </div>
                  <iframe
                    src={fileState.pdfUrl}
                    className="w-full"
                    style={{ height: "calc(100% - 33px)", minHeight: "500px", border: "none" }}
                    title={fileState.filename}
                  />
                </div>
              )}
              {!fileLoading && fileState?.mode === "binary" && (
                <div className="rounded-xl bg-card ring-1 ring-border p-12 flex flex-col items-center justify-center gap-3">
                  <span className="text-muted-foreground/60 text-sm">Binary file — cannot preview</span>
                  <span className="text-muted-foreground/65 text-xs font-mono">{fileState.filename}</span>
                </div>
              )}
              {!fileLoading && !fileState && (
                <div className="rounded-xl bg-card ring-1 ring-border p-12 flex items-center justify-center">
                  <p className="text-muted-foreground/60 text-sm">
                    Select a file from the tree to view its contents
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
