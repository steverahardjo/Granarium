export type FileViewMode = "code" | "pdf" | "binary";

export interface FileViewResult {
  mode: FileViewMode;
  url?: string;
  filename: string;
}

export type FileState = {
  content: string;
  filename: string;
  mode: FileViewMode;
  pdfUrl?: string;
} | null;

const PDF_EXT = ".pdf";
const BINARY_EXTENSIONS = new Set([
  ".png", ".jpg", ".jpeg", ".gif", ".webp", ".svg", ".ico",
  ".woff", ".woff2", ".ttf", ".eot", ".otf",
  ".mp4", ".webm", ".mov", ".avi",
  ".mp3", ".wav", ".ogg", ".flac",
  ".zip", ".tar", ".gz", ".bz2", ".xz", ".7z", ".rar",
  ".exe", ".dll", ".so", ".dylib", ".wasm",
  ".class", ".jar", ".pyc",
  ".db", ".sqlite", ".sqlite3",
  ".lockb", ".bin", ".dat",
]);

export function getFileViewMode(
  path: string,
  owner: string,
  repo: string,
  branch: string,
): FileViewResult {
  const filename = path.split("/").pop() ?? path;
  const lower = path.toLowerCase();

  if (lower.endsWith(PDF_EXT)) {
    const url = `https://raw.githubusercontent.com/${owner}/${repo}/${branch}/${path}`;
    return { mode: "pdf", url, filename };
  }

  const ext = lower.includes(".") ? lower.slice(lower.lastIndexOf(".")) : "";
  if (BINARY_EXTENSIONS.has(ext)) {
    return { mode: "binary", filename };
  }

  if (lower.endsWith(".lockb")) {
    return { mode: "binary", filename };
  }

  // Check filename-only patterns (no extension)
  const binaryBasenames = new Set(["license", "authors", "contributing"]);
  if (binaryBasenames.has(filename.toLowerCase())) {
    return { mode: "code", filename };
  }

  return { mode: "code", filename };
}

export function shouldFetchContent(mode: FileViewMode): boolean {
  return mode === "code";
}
