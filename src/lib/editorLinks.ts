/**
 * "Open in editor" support.
 *
 * The browser only knows `owner/repo` + a repo-relative path, so the absolute
 * path has to come from a local root the operator configures once. The value
 * lives in localStorage (per browser, not per account) — no server round trip,
 * no write endpoint, nothing that can silently launch a process.
 */

const ROOT_KEY = "granarium:local-repo-root";

export type EditorId = "vscode" | "cursor" | "zed" | "nvim";

export interface EditorTarget {
  id: EditorId;
  label: string;
  /** Deep-link only; `nvim` has no registered scheme and is copy-only. */
  link: boolean;
}

export const EDITOR_TARGETS: EditorTarget[] = [
  { id: "vscode", label: "VS Code", link: true },
  { id: "cursor", label: "Cursor", link: true },
  { id: "zed", label: "Zed", link: true },
  { id: "nvim", label: "Neovim", link: false },
];

export function readRepoRoot(): string {
  try {
    return localStorage.getItem(ROOT_KEY) ?? "";
  } catch {
    return "";
  }
}

export function writeRepoRoot(value: string): void {
  try {
    const trimmed = value.trim().replace(/\/+$/, "");
    if (trimmed) localStorage.setItem(ROOT_KEY, trimmed);
    else localStorage.removeItem(ROOT_KEY);
  } catch {
    /* storage disabled — deep links just stay unconfigured */
  }
}

/** Strip leading slashes so `<root>/<segment>` never doubles the separator. */
function segment(value: string): string {
  return value.replace(/^\/+/, "");
}

/**
 * `<root>/<repo segment>/<file path>` — the root points at the folder that
 * *contains* the clones (e.g. `/home/me/Documents/Projects`).
 */
export function resolveLocalPath(
  root: string,
  repo: string,
  filePath: string,
): string {
  const base = root.trim().replace(/\/+$/, "");
  if (!base) return "";
  return `${base}/${segment(repo)}/${segment(filePath)}`;
}

/** `vscode://file/<abs>:<line>:<col>` and friends. */
export function buildEditorUrl(
  editor: EditorId,
  absolutePath: string,
  line = 1,
  column = 1,
): string | null {
  if (!absolutePath) return null;
  const scheme = editor === "nvim" ? null : editor;
  if (!scheme) return null;
  // `vscode://file/<abs path>:<line>:<col>` — the leading slash belongs to the
  // path itself, so the separator must not be added twice.
  const normalized = absolutePath.startsWith("/") ? absolutePath : `/${absolutePath}`;
  return `${scheme}://file${encodeURI(normalized)}:${line}:${column}`;
}

/** Clipboard fallback for terminals: `nvim +12 "/abs/path"`. */
export function buildNvimCommand(absolutePath: string, line = 1): string {
  if (!absolutePath) return "";
  return `nvim +${line} "${absolutePath}"`;
}

/** What a plain terminal user needs even without a configured root. */
export function buildRelativeReference(
  owner: string,
  repo: string,
  filePath: string,
  line = 1,
): string {
  return `${owner}/${repo}:${segment(filePath)}:${line}`;
}
