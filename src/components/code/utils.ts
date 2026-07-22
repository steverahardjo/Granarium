const LANG_LABELS: Record<string, string> = {
  typescript: "TypeScript",
  tsx: "TSX",
  javascript: "JavaScript",
  jsx: "JSX",
  css: "CSS",
  scss: "SCSS",
  html: "HTML",
  markdown: "Markdown",
  mdx: "MDX",
  json: "JSON",
  yaml: "YAML",
  toml: "TOML",
  rust: "Rust",
  go: "Go",
  python: "Python",
  ruby: "Ruby",
  java: "Java",
  c: "C",
  cpp: "C++",
  bash: "Bash",
  zsh: "Shell",
  sql: "SQL",
  graphql: "GraphQL",
  vue: "Vue",
  svelte: "Svelte",
  xml: "XML",
  dockerfile: "Dockerfile",
  makefile: "Makefile",
  text: "Plain Text",
  license: "License",
  astro: "Astro",
  swift: "Swift",
  kotlin: "Kotlin",
  php: "PHP",
  dart: "Dart",
  scala: "Scala",
  elixir: "Elixir",
  haskell: "Haskell",
  lua: "Lua",
  r: "R",
  perl: "Perl",
  clojure: "Clojure",
  cmake: "CMake",
  csv: "CSV",
  diff: "Diff",
  patch: "Patch",
  dotenv: "Env",
  env: "Env",
  gitignore: "Gitignore",
  ignore: "Ignore",
  ini: "INI",
  prisma: "Prisma",
  protobuf: "Protobuf",
  terraform: "Terraform",
  vim: "Vim",
  zig: "Zig",
};

const LANG_COLORS: Record<string, string> = {
  typescript: "#3178C6",
  tsx: "#3178C6",
  javascript: "#F7DF1E",
  jsx: "#F7DF1E",
  css: "#1572B6",
  scss: "#CC6699",
  html: "#E34F26",
  markdown: "#083FA1",
  mdx: "#1B1F24",
  json: "#292929",
  yaml: "#CB171E",
  toml: "#9C4221",
  rust: "#DEA584",
  go: "#00ADD8",
  python: "#3776AB",
  ruby: "#CC342D",
  java: "#ED8B00",
  c: "#555555",
  "c++": "#00599C",
  cpp: "#00599C",
  bash: "#4EAA25",
  zsh: "#4EAA25",
  sql: "#316192",
  graphql: "#E10098",
  vue: "#4FC08D",
  svelte: "#FF3E00",
  xml: "#005FAD",
  dockerfile: "#2496ED",
  makefile: "#6D00CC",
  astro: "#BC52EE",
  swift: "#F05138",
  kotlin: "#7F52FF",
  php: "#777BB4",
  dart: "#0175C2",
  scala: "#DC322F",
  elixir: "#4B275F",
  haskell: "#5E5086",
  lua: "#000080",
  r: "#276DC3",
  perl: "#39457E",
  clojure: "#5881D8",
  cmake: "#064F8C",
  csv: "#237346",
  plaintext: "#888888",
};

export function getLanguageLabel(lang: string | undefined): string {
  if (!lang) return "Plain Text";
  const lower = lang.toLowerCase();
  return LANG_LABELS[lower] ?? lang.charAt(0).toUpperCase() + lang.slice(1);
}

export function getLanguageColor(lang: string | undefined): string {
  if (!lang) return "#888888";
  const lower = lang.toLowerCase();
  return LANG_COLORS[lower] ?? "#888888";
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function ensurePatchHeaders(patch: string, filename: string): string {
  if (patch.startsWith("diff --git") || patch.startsWith("--- ")) return patch;
  return `--- a/${filename}\n+++ b/${filename}\n${patch}`;
}
