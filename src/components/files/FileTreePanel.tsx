import { useEffect, useState, useRef, useMemo } from "react";
import { useFileTree, FileTree, useFileTreeSelection } from "@pierre/trees/react";
import { prepareFileTreeInput } from "@pierre/trees";
import { cachedFetch } from "../../lib/cachedFetch";
import { getTreeStyle } from "../../lib/treeStyles";
import { TreeLoadingSkeleton } from "./TreeLoadingSkeleton";
import { InlineError } from "../ui/InlineError";
import { errorSummary } from "../../lib/apiError";

function useTreePreparedInput(owner: string, repo: string, branch: string) {
  const [preparedInput, setPreparedInput] = useState<ReturnType<typeof prepareFileTreeInput> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError(null);

    cachedFetch<{ blobPaths: string[] }>(
      `/api/github/${owner}/${repo}/tree/${branch}`,
      "tree",
      { signal: controller.signal },
    )
      .then(({ data }) => {
        if (controller.signal.aborted) return;
        const paths: string[] = data.blobPaths ?? [];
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
  appTheme,
  onFileSelect,
}: {
  owner: string;
  repo: string;
  branch: string;
  appTheme: "dark" | "light";
  onFileSelect: (path: string) => void;
}) {
  const { preparedInput, loading, error } = useTreePreparedInput(owner, repo, branch);
  const hostRef = useRef<HTMLDivElement>(null);
  const prevPathRef = useRef<string>("");

  // `useFileTree` requires a prepared input. Until the tree request resolves we
  // hand it an empty one instead of switching shapes to the `paths` variant.
  const emptyInput = useMemo(() => prepareFileTreeInput([]), []);

  const modelResult = useFileTree({
    preparedInput: preparedInput ?? emptyInput,
    icons: { set: "complete", colored: appTheme === "dark" },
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

  const treeStyle = useMemo(() => ({
    ...getTreeStyle(appTheme),
    "--trees-bg-override": "transparent",
    "--trees-font-family-override": "var(--font-mono)",
    "--trees-font-size-override": "13px",
    "--trees-padding-inline-override": "12px",
    "--trees-level-gap-override": "10px",
    "--trees-item-row-gap-override": "4px",
    "--trees-icon-width-override": "16px",
    "--trees-item-padding-x-override": "6px",
    "--trees-item-margin-x-override": "2px",
  } as React.CSSProperties), [appTheme]);

  if (loading) return <TreeLoadingSkeleton rows={12} />;

  if (error) {
    return <InlineError message={errorSummary(error)} className="p-3 text-xs text-red-400/70 rounded-lg" />;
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
        style={{ ...treeStyle, height: "100%", width: "100%" }}
      />
    </div>
  );
}
