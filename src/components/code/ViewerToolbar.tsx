import { useState, useCallback } from "react";
import {
  CaretDown,
  Palette,
  TextColumns,
  TextH,
  ArrowsIn,
  ArrowsOut,
  ArrowsLeftRight,
  ArrowsInSimple,
  ArrowsOutSimple,
  FileText,
} from "@phosphor-icons/react";
import { useClickOutside } from "../code/hooks/useClickOutside";
import { THEMES, type ThemeId } from "../code/types";

export interface ViewerToolbarProps {
  theme: ThemeId;
  mode: "dark" | "light";
  onThemeChange: (theme: ThemeId) => void;
  wrapEnabled: boolean;
  onWrapToggle: () => void;
  showSplitToggle?: boolean;
  splitEnabled?: boolean;
  onSplitToggle?: () => void;
  showViewModeToggle?: boolean;
  viewMode?: "diff" | "single";
  onViewModeToggle?: () => void;
  /** Reading mode: the viewer fills the viewport. Omit to hide the toggle. */
  expanded?: boolean;
  onExpandToggle?: () => void;
}

export function ExpandToggle({
  expanded,
  onToggle,
}: {
  expanded: boolean;
  onToggle: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-pressed={expanded}
      className="p-1.5 rounded text-muted-foreground/55 hover:text-muted-foreground/80 hover:bg-muted transition-colors"
      title={expanded ? "Collapse the viewer (Esc)" : "Expand the viewer (e)"}
    >
      {expanded ? (
        <ArrowsInSimple weight="bold" className="w-3.5 h-3.5" />
      ) : (
        <ArrowsOutSimple weight="bold" className="w-3.5 h-3.5" />
      )}
    </button>
  );
}

export function ViewerToolbar({
  theme,
  mode,
  onThemeChange,
  wrapEnabled,
  onWrapToggle,
  showSplitToggle,
  splitEnabled,
  onSplitToggle,
  showViewModeToggle,
  viewMode,
  onViewModeToggle,
  expanded,
  onExpandToggle,
}: ViewerToolbarProps) {
  const [themeOpen, setThemeOpen] = useState(false);
  const themeRef = useClickOutside(useCallback(() => setThemeOpen(false), []));
  const currentTheme = THEMES.find((t) => t.id === theme) ?? THEMES[0];

  return (
    <div className="flex items-center gap-0.5">
      {showViewModeToggle && onViewModeToggle && (
        <button
          onClick={onViewModeToggle}
          className={`p-1.5 rounded transition-colors ${
            viewMode === "single"
              ? "text-foreground bg-muted"
              : "text-muted-foreground/55 hover:text-muted-foreground/80 hover:bg-muted"
          }`}
          title={viewMode === "diff" ? "View single file" : "View diff"}
        >
          {viewMode === "diff" ? (
            <ArrowsLeftRight weight="bold" className="w-3.5 h-3.5" />
          ) : (
            <FileText weight="bold" className="w-3.5 h-3.5" />
          )}
        </button>
      )}
      {showSplitToggle && onSplitToggle && (
        <button
          onClick={onSplitToggle}
          className="p-1.5 rounded text-muted-foreground/55 hover:text-muted-foreground/80 hover:bg-muted transition-colors"
          title={splitEnabled ? "Switch to unified view" : "Switch to split view"}
        >
          {splitEnabled ? (
            <ArrowsIn weight="bold" className="w-3.5 h-3.5" />
          ) : (
            <ArrowsOut weight="bold" className="w-3.5 h-3.5" />
          )}
        </button>
      )}
      <button
        onClick={onWrapToggle}
        className={`p-1.5 rounded transition-colors ${
          wrapEnabled
            ? "text-foreground bg-muted"
            : "text-muted-foreground/55 hover:text-muted-foreground/80 hover:bg-muted"
        }`}
        title={wrapEnabled ? "Disable word wrap" : "Enable word wrap"}
      >
        {wrapEnabled ? (
          <TextColumns weight="bold" className="w-3.5 h-3.5" />
        ) : (
          <TextH weight="bold" className="w-3.5 h-3.5" />
        )}
      </button>
      {onExpandToggle && (
        <ExpandToggle expanded={Boolean(expanded)} onToggle={onExpandToggle} />
      )}
      <div ref={themeRef} className="relative">
        <button
          onClick={() => setThemeOpen(!themeOpen)}
          className="flex items-center gap-1 text-[10px] text-muted-foreground/55 hover:text-muted-foreground/80 transition-colors px-1.5 py-1 rounded"
        >
          <Palette className="w-3 h-3" />
          <span className="max-w-[80px] truncate hidden sm:inline">{currentTheme.label}</span>
          <CaretDown className={`w-2.5 h-2.5 transition-transform ${themeOpen ? "rotate-180" : ""}`} />
        </button>
        {themeOpen && (
          <div className="absolute right-0 top-full mt-1 z-50 min-w-[180px] rounded-lg bg-popover ring-1 ring-border shadow-lg py-1 max-h-[260px] overflow-y-auto">
            {THEMES.filter((t) => t.kind === mode).map((t) => (
              <button
                key={t.id}
                onClick={() => { onThemeChange(t.id); setThemeOpen(false); }}
                className={`w-full text-left px-3 py-1.5 text-[11px] transition-colors ${
                  theme === t.id
                    ? "text-foreground bg-muted"
                    : "text-muted-foreground/70 hover:bg-muted hover:text-foreground"
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
