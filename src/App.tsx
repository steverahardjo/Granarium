import { useState, useCallback } from "react";
import { MagnifyingGlass, CaretRight, Sun, Moon, ArrowSquareOut } from "@phosphor-icons/react";
import { RepoHeader } from "./components/repo/RepoHeader";
import { InfiniteCommitList } from "./components/commits/CommitList";
import { BranchTreeView } from "./components/branches/BranchTreeView";
import { FileTreePanel } from "./components/files/FileTreePanel";
import { CodeViewer } from "./components/code/FileViewer";
import { useApi } from "./lib/useApi";
import "./index.css";

function App() {
  const [input, setInput] = useState("facebook/react");
  const [ownerRepo, setOwnerRepo] = useState<{ owner: string; repo: string } | null>(null);
  const [branch, setBranch] = useState<string>("main");
  const [selectedFile, setSelectedFile] = useState<string | null>(null);
  const [fileContent, setFileContent] = useState<{ content: string; filename: string } | null>(null);
  const [fileLoading, setFileLoading] = useState(false);
  const [theme, setTheme] = useState<"dark" | "light">("dark");

  const handleSearch = useCallback((e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = input.trim();
    if (!trimmed) return;
    const parts = trimmed.split("/");
    if (parts.length >= 2) {
      setOwnerRepo({ owner: parts[0]!, repo: parts.slice(1).join("/") });
      setSelectedFile(null);
      setFileContent(null);
    }
  }, [input]);

  const handleFileSelect = useCallback(async (path: string) => {
    if (!ownerRepo) return;
    setSelectedFile(path);
    setFileLoading(true);
    try {
      const res = await fetch(
        `/api/github/${ownerRepo.owner}/${ownerRepo.repo}/blob/${branch}/${path}`,
      );
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      if (data.type === "file" && data.content) {
        setFileContent({ content: data.content, filename: data.name ?? path.split("/").pop() ?? path });
      } else {
        setFileContent(null);
      }
    } catch {
      setFileContent(null);
      setSelectedFile(null);
    } finally {
      setFileLoading(false);
    }
  }, [ownerRepo, branch]);

  const apiUrl = ownerRepo
    ? `/api/github/${ownerRepo.owner}/${ownerRepo.repo}`
    : null;
  const { data: repoMeta, loading: metaLoading, error: metaError } = useApi<any>(apiUrl);

  const toggleTheme = () => {
    const next = theme === "dark" ? "light" : "dark";
    setTheme(next);
    document.documentElement.classList.toggle("dark", next === "dark");
    document.documentElement.classList.toggle("light", next === "light");
  };

  if (!ownerRepo) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="fluid-mesh-bg" />
        <div className="relative z-10 w-full max-w-lg px-6">
          <h1 className="text-3xl font-bold text-white/90 tracking-tight mb-2">
            Granarium
          </h1>
          <p className="text-white/40 text-sm mb-8">
            A hyper-performant, stylish frontend for GitHub repositories.
          </p>
          <form onSubmit={handleSearch} className="flex gap-2">
            <div className="flex-1 relative">
              <MagnifyingGlass weight="bold" className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-white/25" />
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="owner/repo (e.g. facebook/react)"
                className="w-full bg-white/[0.04] border border-white/[0.06] rounded-xl pl-10 pr-4 py-3 text-sm text-white/80 placeholder:text-white/20 focus:outline-none focus:border-white/[0.15] transition-all duration-500 ease-[cubic-bezier(0.32,0.72,0,1)]"
              />
            </div>
            <button
              type="submit"
              className="bg-white/[0.06] hover:bg-white/[0.10] border border-white/[0.06] rounded-xl px-4 py-3 text-white/60 hover:text-white/90 transition-all duration-500 ease-[cubic-bezier(0.32,0.72,0,1)]"
            >
              <CaretRight weight="bold" className="w-4 h-4" />
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className={`min-h-screen bg-background ${theme}`}>
      <div className="fluid-mesh-bg" />

      <header className="sticky top-0 z-50 backdrop-blur-xl border-b border-white/[0.04]">
        <div className="max-w-screen-2xl mx-auto px-6 py-3 flex items-center gap-4">
          <form onSubmit={handleSearch} className="flex items-center gap-2 flex-1 max-w-md">
            <MagnifyingGlass weight="bold" className="w-4 h-4 text-white/25 shrink-0" />
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="owner/repo"
              className="bg-transparent border-none text-sm text-white/60 placeholder:text-white/20 focus:outline-none focus:text-white/80 flex-1 min-w-0 transition-colors duration-300"
            />
          </form>
          <div className="flex items-center gap-3 ml-auto">
            <a
              href={repoMeta?.html_url ?? `https://github.com/${ownerRepo.owner}/${ownerRepo.repo}`}
              target="_blank"
              rel="noreferrer"
              className="text-white/25 hover:text-white/50 transition-colors duration-300"
              title="Open on GitHub"
            >
              <ArrowSquareOut weight="bold" className="w-4 h-4" />
            </a>
            <button
              onClick={toggleTheme}
              className="text-white/25 hover:text-white/50 transition-colors duration-300"
              title="Toggle theme"
            >
              {theme === "dark" ? (
                <Sun weight="bold" className="w-4 h-4" />
              ) : (
                <Moon weight="bold" className="w-4 h-4" />
              )}
            </button>
          </div>
        </div>
      </header>

      <main className="relative z-10 max-w-screen-2xl mx-auto px-6 py-8">
        <section className="animate-fade-up mb-8">
          {metaLoading && (
            <div className="rounded-[1.25rem] bg-white/[0.03] p-8 animate-pulse">
              <div className="h-8 bg-white/[0.04] rounded w-1/3 mb-4" />
              <div className="h-4 bg-white/[0.02] rounded w-2/3 mb-6" />
              <div className="flex gap-6">
                <div className="h-4 bg-white/[0.02] rounded w-20" />
                <div className="h-4 bg-white/[0.02] rounded w-20" />
                <div className="h-4 bg-white/[0.02] rounded w-20" />
              </div>
            </div>
          )}
          {metaError && (
            <div className="rounded-[1.25rem] bg-red-400/[0.03] border border-red-400/10 p-6 text-red-400/70 text-sm">
              Failed to load repository: {metaError}
            </div>
          )}
          {repoMeta && <RepoHeader meta={repoMeta} />}
        </section>

        <div className="grid grid-cols-[260px_1fr] gap-8 animate-fade-up" style={{ animationDelay: "0.1s", animationFillMode: "both" }}>
          <aside className="flex flex-col gap-6">
            <div className="rounded-2xl bg-white/[0.02] ring-1 ring-white/[0.04] p-[1px]">
              <div className="rounded-[calc(1rem-1px)] bg-[#080808] p-4">
                <BranchTreeView
                  owner={ownerRepo.owner}
                  repo={ownerRepo.repo}
                  onBranchSelect={(b) => {
                    setBranch(b);
                    setSelectedFile(null);
                    setFileContent(null);
                  }}
                  selectedBranch={branch}
                />
              </div>
            </div>
          </aside>

          <div className="flex flex-col gap-6">
            <div className="grid grid-cols-[300px_1fr] gap-6">
              <div className="rounded-2xl bg-white/[0.02] ring-1 ring-white/[0.04] p-[1px]">
                <div className="rounded-[calc(1rem-1px)] bg-[#080808] p-4">
                  <FileTreePanel
                    owner={ownerRepo.owner}
                    repo={ownerRepo.repo}
                    branch={branch}
                    onFileSelect={handleFileSelect}
                  />
                </div>
              </div>

              <div className="min-h-[400px]">
                {fileLoading && (
                  <div className="rounded-xl bg-[#0a0a0a] ring-1 ring-white/[0.05] p-8 animate-pulse space-y-3">
                    <div className="h-4 bg-white/[0.03] rounded w-1/3" />
                    {Array.from({ length: 8 }).map((_, i) => (
                      <div key={i} className="h-3 bg-white/[0.02] rounded" style={{ width: `${50 + (i % 5) * 10}%` }} />
                    ))}
                  </div>
                )}
                {!fileLoading && fileContent && (
                  <CodeViewer
                    content={fileContent.content}
                    filename={fileContent.filename}
                  />
                )}
                {!fileLoading && !fileContent && (
                  <div className="rounded-xl bg-[#0a0a0a] ring-1 ring-white/[0.05] p-12 flex items-center justify-center">
                    <p className="text-white/15 text-sm">
                      Select a file from the tree to view its contents
                    </p>
                  </div>
                )}
              </div>
            </div>

            <div className="rounded-2xl bg-white/[0.02] ring-1 ring-white/[0.04] p-[1px]">
              <div className="rounded-[calc(1rem-1px)] bg-[#080808] p-5">
                <InfiniteCommitList
                  owner={ownerRepo.owner}
                  repo={ownerRepo.repo}
                  branch={branch}
                />
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}

export { App };
export default App;
