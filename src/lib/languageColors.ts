/**
 * GitHub's linguist palette, keyed by the exact names the languages API
 * returns. Shared by the repo header's language bar and the dashboard's
 * inspector card so a language keeps one colour everywhere.
 */
export const LANGUAGE_COLORS: Record<string, string> = {
  JavaScript: "#f1e05a",
  TypeScript: "#3178c6",
  Rust: "#dea584",
  Python: "#3572A5",
  Go: "#00ADD8",
  Java: "#b07219",
  Ruby: "#701516",
  C: "#555555",
  "C++": "#f34b7d",
  HTML: "#e34c26",
  CSS: "#563d7c",
  Shell: "#89e051",
  Swift: "#F05138",
  Kotlin: "#A97BFF",
  Dart: "#00B4AB",
  Lua: "#000080",
  Scala: "#c22d40",
};

/** Languages outside the palette share one neutral grey. */
export const UNKNOWN_LANGUAGE_COLOR = "#6b7280";

export function languageColor(name: string): string {
  return LANGUAGE_COLORS[name] ?? UNKNOWN_LANGUAGE_COLOR;
}

export interface LanguageShare {
  name: string;
  bytes: number;
  /** Share of the repo's counted bytes, 0–100. */
  percent: number;
}

/**
 * A repo's byte counts as ordered shares — biggest language first, each with
 * its percentage of the total. Empty when the repo has no counted bytes, so
 * callers can treat "no data" and "empty repo" alike.
 */
export function languageShares(languages: Record<string, number>): LanguageShare[] {
  const total = Object.values(languages).reduce((sum, n) => sum + n, 0);
  if (total <= 0) return [];
  return Object.entries(languages)
    .sort(([, a], [, b]) => b - a)
    .map(([name, bytes]) => ({ name, bytes, percent: (bytes / total) * 100 }));
}
