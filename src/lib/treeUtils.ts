import type { FileTreeRowDecorationContext } from "@pierre/trees";

export type GitStatus = "added" | "deleted" | "renamed" | "modified";

export const GIT_STATUS_MAP: Record<string, GitStatus> = {
  added: "added",
  removed: "deleted",
  renamed: "renamed",
  modified: "modified",
};

export interface FileLike {
  filename: string;
  status: string;
  additions: number;
  deletions: number;
}

export function filesToPaths(files: FileLike[]): string[] {
  return files.map((f) => f.filename);
}

export function filesToGitStatus(
  files: FileLike[],
): { path: string; status: GitStatus }[] | undefined {
  const result = files
    .map((f) => {
      const status = GIT_STATUS_MAP[f.status];
      return status ? { path: f.filename, status } : null;
    })
    .filter(Boolean) as { path: string; status: GitStatus }[];
  return result.length > 0 ? result : undefined;
}

export function createDiffRowDecoration(
  filesRef: { current: FileLike[] },
): (ctx: FileTreeRowDecorationContext) => { text: string } | null {
  return (ctx: FileTreeRowDecorationContext) => {
    const file = filesRef.current.find((f) => f.filename === ctx.item.path);
    if (!file) return null;
    const parts: string[] = [];
    if (file.additions > 0) parts.push(`+${file.additions}`);
    if (file.deletions > 0) parts.push(`\u2212${file.deletions}`);
    return parts.length ? { text: parts.join(" ") } : null;
  };
}

export function createSelectionHandler(
  onSelectFile: (path: string) => void,
): (selected: readonly string[]) => void {
  return (selected: readonly string[]) => {
    if (selected.length > 0) onSelectFile(selected[0]!);
  };
}
