import { useEffect, useMemo, useCallback, useRef } from "react";
import { useFileTree, FileTree, useFileTreeSelection } from "@pierre/trees/react";
import { prepareFileTreeInput } from "@pierre/trees";
import { getTreeStyle } from "../../lib/treeStyles";
import {
  filesToPaths,
  filesToGitStatus,
  createDiffRowDecoration,
  createSelectionHandler,
  type FileLike,
} from "../../lib/treeUtils";
import { TreeLoadingSkeleton } from "../files/TreeLoadingSkeleton";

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
  const paths = useMemo(() => filesToPaths(files), [files]);

  const preparedInput = useMemo(
    () => (paths.length > 0 ? prepareFileTreeInput(paths, { sort: "default" }) : undefined),
    [paths],
  );

  const gitStatus = useMemo(() => filesToGitStatus(files), [files]);

  const filesRef = useRef(files);
  filesRef.current = files;
  const rowDecoration = useMemo(() => createDiffRowDecoration(filesRef), [filesRef]);
  const handleSelectionChange = useMemo(() => createSelectionHandler(onSelectFile), [onSelectFile]);

  const { model } = useFileTree({
    paths: [],
    renderRowDecoration: rowDecoration,
    onSelectionChange: handleSelectionChange,
    search: true,
    fileTreeSearchMode: "hide-non-matches",
    searchBlurBehavior: "retain",
    initialExpansion: 1,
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

  if (loading) return <TreeLoadingSkeleton rows={10} />;

  const treeStyle = getTreeStyle(appTheme);

  return (
    <div style={{ height: "100%", width: "100%", overflow: "hidden" }}>
      <FileTree model={model} className="h-full" style={treeStyle} />
    </div>
  );
}
