import { useState, useCallback, useEffect } from "react";

export type ShortcutContext =
  | "global"
  | "home"
  | "repo"
  | "file-tree"
  | "code-viewer"
  | "commit-bar";

export interface ShortcutDef {
  keys: string;
  action: string;
}

export const SHORTCUTS: Record<ShortcutContext, ShortcutDef[]> = {
  global: [
    { keys: "Esc", action: "Enter / exit keyboard guide mode" },
    { keys: "Ctrl + K", action: "Open command palette" },
    { keys: "Ctrl + Shift + T", action: "Toggle dark / light theme" },
  ],
  home: [
    { keys: "j / ↓", action: "Select next repository" },
    { keys: "k / ↑", action: "Select previous repository" },
    { keys: "Enter", action: "Open selected repository" },
    { keys: "/", action: "Focus search bar" },
    { keys: "gg", action: "Scroll to top of list" },
    { keys: "G", action: "Scroll to bottom of list" },
  ],
  repo: [
    { keys: "t", action: "Focus file tree" },
    { keys: "c", action: "Focus code viewer" },
    { keys: "Ctrl + Shift + C", action: "Toggle commit bar" },
    { keys: "g  b", action: "Go to branch / tag selector" },
  ],
  "file-tree": [
    { keys: "j / ↓", action: "Move selection down" },
    { keys: "k / ↑", action: "Move selection up" },
    { keys: "h / ←", action: "Collapse directory" },
    { keys: "l / →", action: "Expand directory" },
    { keys: "Enter", action: "Open selected file" },
    { keys: "/", action: "Search in file tree" },
    { keys: "Shift + ↓", action: "Jump 5 files down" },
    { keys: "Shift + ↑", action: "Jump 5 files up" },
    { keys: "Esc", action: "Blur file tree" },
  ],
  "code-viewer": [
    { keys: "j", action: "Scroll down" },
    { keys: "k", action: "Scroll up" },
    { keys: "d", action: "Scroll half page down" },
    { keys: "u", action: "Scroll half page up" },
    { keys: "gg", action: "Scroll to top of file" },
    { keys: "G", action: "Scroll to bottom of file" },
    { keys: "Ctrl + F", action: "Find in file" },
  ],
  "commit-bar": [
    { keys: "j / ↓", action: "Next commit" },
    { keys: "k / ↑", action: "Previous commit" },
    { keys: "Enter", action: "Open commit diff" },
    { keys: "Esc", action: "Close commit bar" },
  ],
};

export const CONTEXT_LABELS: Record<ShortcutContext, string> = {
  global: "Global",
  home: "Repository List",
  repo: "Repository View",
  "file-tree": "File Tree",
  "code-viewer": "Code Viewer",
  "commit-bar": "Commit Bar",
};

export function useKeyboardGuide() {
  const [guideOpen, setGuideOpen] = useState(false);
  const [activeContext, setActiveContext] = useState<ShortcutContext>("global");

  const toggleGuide = useCallback(() => {
    setGuideOpen((prev) => !prev);
  }, []);

  const openGuide = useCallback(() => {
    setGuideOpen(true);
  }, []);

  const closeGuide = useCallback(() => {
    setGuideOpen(false);
  }, []);

  useEffect(() => {
    if (!guideOpen) return;

    const handler = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        closeGuide();
      }
    };

    document.addEventListener("keydown", handler);
    return () => document.removeEventListener("keydown", handler);
  }, [guideOpen, closeGuide]);

  return {
    guideOpen,
    activeContext,
    setActiveContext,
    toggleGuide,
    openGuide,
    closeGuide,
  };
}
