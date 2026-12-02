export const THEMES = [
  { id: "github-dark-default", label: "GitHub Dark", kind: "dark" },
  { id: "github-light-default", label: "GitHub Light", kind: "light" },
  { id: "catppuccin-mocha", label: "Catppuccin Mocha", kind: "dark" },
  { id: "catppuccin-latte", label: "Catppuccin Latte", kind: "light" },
  { id: "dracula", label: "Dracula", kind: "dark" },
  { id: "nord", label: "Nord", kind: "dark" },
  { id: "one-dark-pro", label: "One Dark Pro", kind: "dark" },
  { id: "one-light", label: "One Light", kind: "light" },
  { id: "vesper", label: "Vesper", kind: "dark" },
  { id: "monokai", label: "Monokai", kind: "dark" },
] as const;

export type ThemeId = (typeof THEMES)[number]["id"];

export interface CodeViewerProps {
  content: string;
  filename: string;
  language?: string;
  mode: "dark" | "light";
  theme: ThemeId;
  onThemeChange: (theme: ThemeId) => void;
  /** Repo identity, so the toolbar can build an "open in editor" link. */
  owner?: string;
  repo?: string;
  /** Repo-relative path; falls back to `filename` when the caller has no path. */
  filePath?: string;
}
