import { useEffect, useMemo, useCallback, useRef } from "react";
import { useFileTree, FileTree, useFileTreeSelection } from "@pierre/trees/react";
import { prepareFileTreeInput } from "@pierre/trees";
import type { FileTreeRowDecorationContext } from "@pierre/trees";

type GitStatus = "added" | "deleted" | "renamed" | "modified";

const STATUS_MAP: Record<string, GitStatus> = {
  added: "added",
  removed: "deleted",
  renamed: "renamed",
  modified: "modified",
};

interface FileLike {
  filename: string;
  status: string;
  additions: number;
  deletions: number;
}

const SHARED_STYLE = {
  "--trees-font-family-override": "var(--font-sans, inherit)",
  "--trees-font-size-override": "12px",
  "--trees-density-override": "0.92",
  "--trees-item-margin-x-override": "4px",
  "--trees-padding-inline-override": "8px",
  "--trees-border-radius-override": "6px",
  "--trees-level-gap-override": "10px",
  "--trees-item-row-gap-override": "4px",
  "--trees-icon-width-override": "16px",
  "--trees-item-padding-x-override": "6px",
  "--trees-focus-ring-width-override": "1px",
} as React.CSSProperties;

const TREE_STYLE_DARK: React.CSSProperties = {
  ...SHARED_STYLE,
  colorScheme: "dark",
  "--trees-bg-override": "oklch(20.5% 0 0)",
  "--trees-fg-override": "oklch(98.5% 0 0)",
  "--trees-fg-muted-override": "oklch(75% 0 0)",
  "--trees-bg-muted-override": "oklch(26.9% 0 0)",
  "--trees-search-fg-override": "oklch(85% 0 0)",
  "--trees-search-bg-override": "oklch(20% 0 0)",
  "--trees-border-color-override": "oklch(100% 0 0 / 0.12)",
  "--trees-selected-fg-override": "oklch(97% 0.04 250)",
  "--trees-selected-bg-override": "oklch(35% 0.08 250)",
  "--trees-selected-border-color-override": "oklch(65% 0.2 250)",
  "--trees-selected-focused-border-color-override": "oklch(75% 0.2 250)",
  "--trees-focus-ring-color-override": "oklch(70% 0.15 250)",
  "--trees-accent-override": "rgba(139,92,246,0.6)",
} as React.CSSProperties;

const TREE_STYLE_LIGHT: React.CSSProperties = {
  ...SHARED_STYLE,
  colorScheme: "light",
  "--trees-bg-override": "oklch(98.5% 0 0)",
  "--trees-fg-override": "oklch(0% 0 0)",
  "--trees-fg-muted-override": "oklch(25% 0 0)",
  "--trees-bg-muted-override": "oklch(96% 0 0)",
  "--trees-search-fg-override": "oklch(5% 0 0)",
  "--trees-search-bg-override": "oklch(100% 0 0)",
  "--trees-border-color-override": "oklch(92% 0 0)",
  "--trees-selected-fg-override": "oklch(0% 0 0)",
  "--trees-selected-bg-override": "oklch(92% 0.06 250)",
  "--trees-selected-border-color-override": "oklch(65% 0.15 250)",
  "--trees-selected-focused-border-color-override": "oklch(55% 0.2 250)",
  "--trees-focus-ring-color-override": "oklch(50% 0.15 250)",
  "--trees-accent-override": "rgba(139,92,246,0.6)",
} as React.CSSProperties;

export function PullFileTree({
  files,
  loading,
  onSelectFile,
  appTheme,
}: {
  files: FileLike[];
  loading: boolean;
  onSelectFile: (path: string) => void;
  appTheme: "dark" | "light";
}) {
  const paths = useMemo(() => files.map((f) => f.filename), [files]);

  const preparedInput = useMemo(
    () => (paths.length > 0 ? prepareFileTreeInput(paths, { sort: "default" }) : undefined),
    [paths],
  );

  const gitStatus = useMemo(
    () =>
      files
        .map((f) => {
          const status = STATUS_MAP[f.status];
          return status ? { path: f.filename, status } : null;
        })
        .filter(Boolean) as { path: string; status: GitStatus }[] | undefined,
    [files],
  );

  const filesRef = useRef(files);
  filesRef.current = files;

  const rowDecoration = useCallback((ctx: FileTreeRowDecorationContext) => {
    const file = filesRef.current.find((f) => f.filename === ctx.item.path);
    if (!file) return null;
    const parts: string[] = [];
    if (file.additions > 0) parts.push(`+${file.additions}`);
    if (file.deletions > 0) parts.push(`−${file.deletions}`);
    return parts.length ? { text: parts.join(" ") } : null;
  }, []);

  const handleSelectionChange = useCallback(
    (selected: readonly string[]) => {
      if (selected.length > 0) onSelectFile(selected[0]!);
    },
    [onSelectFile],
  );

  const { model } = useFileTree({
    paths: [],
    renderRowDecoration: rowDecoration,
    onSelectionChange: handleSelectionChange,
    search: true,
    fileTreeSearchMode: "hide-non-matches",
    searchBlurBehavior: "retain",
    initialVisibleRowCount: 20,
    overscan: 5,
    density: "compact",
  });

  const selection = useFileTreeSelection(model);

  useEffect(() => {
    if (preparedInput) {
      model.resetPaths({ preparedInput });
    }
  }, [model, preparedInput]);

  useEffect(() => {
    model.setGitStatus(gitStatus);
  }, [model, gitStatus]);

  useEffect(() => {
    if (selection.length === 0) return;
    const selected = selection[0];
    if (selected) {
      const item = model.getItem(selected);
      if (item && !item.isDirectory()) {
        onSelectFile(selected);
      }
    }
  }, [selection, model, onSelectFile]);

  const treeStyle = appTheme === "dark" ? TREE_STYLE_DARK : TREE_STYLE_LIGHT;

  if (loading) {
    return (
      <div className="p-3 space-y-1.5 animate-pulse">
        {Array.from({ length: 10 }).map((_, i) => (
          <div
            key={i}
            className="h-3 bg-secondary rounded"
            style={{ width: `${60 + (i % 4) * 15}%`, marginLeft: `${(i % 3) * 12}px` }}
          />
        ))}
      </div>
    );
  }

  return (
    <div style={{ height: "100%", width: "100%", overflow: "hidden" }}>
      <FileTree model={model} className="h-full" style={treeStyle} />
    </div>
  );
}
