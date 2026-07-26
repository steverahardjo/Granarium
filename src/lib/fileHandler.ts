export type FileViewMode = "code" | "markdown" | "pdf" | "image" | "audio" | "table" | "binary";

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
  rawUrl?: string;
} | null;

const MARKDOWN_EXTENSIONS = new Set([".md", ".mdx", ".markdown"]);

const IMAGE_EXTENSIONS = new Set([
  ".png", ".jpg", ".jpeg", ".gif", ".webp", ".svg", ".ico", ".bmp", ".tiff", ".tif",
]);

const AUDIO_EXTENSIONS = new Set([
  ".mp3", ".wav", ".ogg", ".flac", ".aac", ".m4a", ".opus", ".wma",
]);

const TABLE_EXTENSIONS = new Set([
  ".csv", ".tsv", ".tab",
]);

const VIDEO_EXTENSIONS = new Set([
  ".mp4", ".webm", ".mov", ".avi", ".mkv", ".flv", ".wmv",
]);

const PDF_EXT = ".pdf";
const BINARY_EXTENSIONS = new Set([
  ".woff", ".woff2", ".ttf", ".eot", ".otf",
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
  const ext = lower.includes(".") ? lower.slice(lower.lastIndexOf(".")) : "";
  const rawUrl = `https://raw.githubusercontent.com/${owner}/${repo}/${branch}/${path}`;

  if (MARKDOWN_EXTENSIONS.has(ext)) {
    return { mode: "markdown", filename };
  }

  if (lower.endsWith(PDF_EXT)) {
    return { mode: "pdf", url: rawUrl, filename };
  }

  if (IMAGE_EXTENSIONS.has(ext)) {
    return { mode: "image", url: rawUrl, filename };
  }

  if (AUDIO_EXTENSIONS.has(ext)) {
    return { mode: "audio", url: rawUrl, filename };
  }

  if (TABLE_EXTENSIONS.has(ext)) {
    return { mode: "table", filename };
  }

  if (VIDEO_EXTENSIONS.has(ext)) {
    return { mode: "binary", filename };
  }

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
  return mode === "code" || mode === "markdown" || mode === "table";
}
