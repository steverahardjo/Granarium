import { useEffect, useState, useRef } from "react";
import { useFileTree, FileTree, useFileTreeSelection } from "@pierre/trees/react";
import { prepareFileTreeInput } from "@pierre/trees";

function useTreePreparedInput(owner: string, repo: string, branch: string) {
  const [preparedInput, setPreparedInput] = useState<ReturnType<typeof prepareFileTreeInput> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError(null);

    fetch(`/api/github/${owner}/${repo}/tree/${branch}`, { signal: controller.signal })
      .then((r) => { if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.json(); })
      .then((d) => {
        if (controller.signal.aborted) return;
        const paths: string[] = d.blobPaths ?? [];
        const prepared = prepareFileTreeInput(paths);
        setPreparedInput(prepared);
        setLoading(false);
      })
      .catch((e) => {
        if (!controller.signal.aborted && e.name !== "AbortError") {
          setError(e.message); setLoading(false);
        }
      });

    return () => controller.abort();
  }, [owner, repo, branch]);

  return { preparedInput, loading, error };
}

export function FileTreePanel({
  owner,
  repo,
  branch,
  onFileSelect,
}: {
  owner: string;
  repo: string;
  branch: string;
  onFileSelect: (path: string) => void;
}) {
  const { preparedInput, loading, error } = useTreePreparedInput(owner, repo, branch);
  const hostRef = useRef<HTMLDivElement>(null);
  const prevPathRef = useRef<string>("");

  const modelResult = useFileTree({
    preparedInput: preparedInput ?? undefined,
    paths: preparedInput ? undefined : [],
    icons: { set: "complete", colored: true },
    search: true,
    density: "compact",
    initialExpansion: 1,
    initialVisibleRowCount: 25,
    overscan: 8,
    fileTreeSearchMode: "hide-non-matches",
    searchBlurBehavior: "retain",
  });

  const { model } = modelResult;
  const selection = useFileTreeSelection(model);

  useEffect(() => {
    if (preparedInput) {
      model.resetPaths({ preparedInput } as any);
    }
  }, [preparedInput, model]);

  useEffect(() => {
    if (selection.length === 0) return;
    const selected = selection[0];
    if (selected && selected !== prevPathRef.current) {
      const item = model.getItem(selected);
      if (item && !item.isDirectory()) {
        prevPathRef.current = selected;
        onFileSelect(selected);
      }
    }
  }, [selection, model, onFileSelect]);

  if (loading) {
    return (
      <div className="space-y-1">
        {Array.from({ length: 12 }).map((_, i) => (
          <div
            key={i}
            className="h-6 bg-white/[0.02] rounded-md animate-pulse"
            style={{ width: `${80 - (i % 5) * 10}%`, marginLeft: `${(i % 4) * 14}px` }}
          />
        ))}
      </div>
    );
  }

  if (error) {
    return (
      <div className="text-red-400/70 text-xs p-3 rounded-lg bg-red-400/[0.03] border border-red-400/10">
        {error}
      </div>
    );
  }

  return (
    <div
      ref={hostRef}
      style={{
        height: "100%",
        width: "100%",
        overflow: "hidden",
        background: "transparent",
      }}
    >
      <FileTree
        model={model}
        className="[--trees-bg-override:transparent] [--trees-fg-override:rgba(255,255,255,0.65)] [--trees-fg-muted-override:rgba(255,255,255,0.35)] [--trees-accent-override:rgba(139,92,246,0.6)] [--trees-bg-muted-override:rgba(255,255,255,0.04)] [--trees-selected-bg-override:rgba(255,255,255,0.07)] [--trees-selected-fg-override:rgba(255,255,255,0.9)] [--trees-border-color-override:rgba(255,255,255,0.05)] [--trees-input-bg-override:rgba(255,255,255,0.04)] [--trees-search-bg-override:rgba(255,255,255,0.04)] [--trees-search-fg-override:rgba(255,255,255,0.65)] [--trees-font-family-override:var(--font-mono)] [--trees-font-size-override:13px] [--trees-scrollbar-thumb-override:rgba(255,255,255,0.08)] [--trees-focus-ring-color-override:rgba(139,92,246,0.4)] [--trees-focus-ring-width-override:1px] [--trees-padding-inline-override:12px] [--trees-border-radius-override:6px] [--trees-level-gap-override:10px] [--trees-item-row-gap-override:4px] [--trees-icon-width-override:16px] [--trees-item-padding-x-override:6px] [--trees-item-margin-x-override:2px]"
        style={{ height: "100%", width: "100%" }}
      />
    </div>
  );
}
