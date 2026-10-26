const SHARED = {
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
  "--trees-accent-override": "rgba(139,92,246,0.6)",
} as React.CSSProperties;

export const TREE_STYLE_DARK: React.CSSProperties = {
  ...SHARED,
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
} as React.CSSProperties;

export const TREE_STYLE_LIGHT: React.CSSProperties = {
  ...SHARED,
  colorScheme: "light",
  "--trees-bg-override": "oklch(98.5% 0 0)",
  "--trees-fg-override": "oklch(0% 0 0)",
  "--trees-fg-muted-override": "oklch(25% 0 0)",
  "--trees-bg-muted-override": "oklch(96% 0 0)",
  "--trees-search-fg-override": "oklch(5% 0 0)",
  "--trees-search-bg-override": "oklch(100% 0 0)",
  "--trees-border-color-override": "oklch(88% 0 0)",
  "--trees-accent-override": "oklch(20% 0 0 / 0.6)",
  "--trees-selected-fg-override": "oklch(0% 0 0)",
  "--trees-selected-bg-override": "oklch(90% 0 0)",
  "--trees-selected-border-color-override": "oklch(60% 0 0)",
  "--trees-selected-focused-border-color-override": "oklch(40% 0 0)",
  "--trees-focus-ring-color-override": "oklch(40% 0 0 / 0.4)",
} as React.CSSProperties;

export function getTreeStyle(theme: "dark" | "light"): React.CSSProperties {
  return theme === "dark" ? TREE_STYLE_DARK : TREE_STYLE_LIGHT;
}
