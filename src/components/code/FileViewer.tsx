import { useState, useMemo, useCallback } from "react";
import { File } from "@pierre/diffs/react";
import { getFiletypeFromFileName } from "@pierre/diffs";
import type { FileContents } from "@pierre/diffs";
import { Code, CaretDown, Palette, Copy, Check } from "@phosphor-icons/react";
import { useCopyToClipboard } from "./hooks/useCopyToClipboard";
import { useClickOutside } from "./hooks/useClickOutside";
import { THEMES, type ThemeId, type CodeViewerProps } from "./types";
import { getLanguageLabel, getLanguageColor, formatFileSize } from "./utils";

export { THEMES };
export type { ThemeId };

export function CodeViewer({
  content,
  filename,
  language: forcedLang,
  mode,
  theme,
  onThemeChange,
}: CodeViewerProps) {
  const { copied, copy } = useCopyToClipboard();
  const [themeOpen, setThemeOpen] = useState(false);
  const themeRef = useClickOutside(useCallback(() => setThemeOpen(false), []));

  const detectedLang = useMemo(
    () => forcedLang ?? getFiletypeFromFileName(filename),
    [filename, forcedLang],
  );
  const langLabel = getLanguageLabel(detectedLang);
  const langColor = getLanguageColor(detectedLang);

  const file = useMemo<FileContents>(
    () => ({
      name: filename,
      contents: content,
      ...(forcedLang ? { lang: forcedLang } : {}),
    }),
    [filename, content, forcedLang],
  );

  const fileSize = useMemo(() => {
    const bytes = new TextEncoder().encode(content).length;
    return formatFileSize(bytes);
  }, [content]);

  const lineCount = content.split("\n").length;
  const currentTheme = THEMES.find((t) => t.id === theme) ?? THEMES[0];

  return (
    <div className="rounded-xl bg-card ring-1 ring-border overflow-hidden relative">
      <div className="flex items-center justify-between px-4 py-2 border-b border-border bg-secondary">
        <div className="flex items-center gap-2 text-xs text-muted-foreground/85">
          <Code weight="bold" className="w-3.5 h-3.5" />
          <span className="font-mono text-[11px]">{filename}</span>
          <span
            className="text-[10px] px-1.5 py-0.5 rounded font-mono border"
            style={{
              color: langColor,
              borderColor: `${langColor}40`,
              backgroundColor: `${langColor}14`,
            }}
          >
            {langLabel}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-[10px] text-muted-foreground/65 font-mono">{fileSize}</span>
          <span className="text-[10px] text-muted-foreground/65 font-mono">
            {lineCount} {lineCount === 1 ? "line" : "lines"}
          </span>
          <div ref={themeRef} className="relative">
            <button
              onClick={() => setThemeOpen(!themeOpen)}
              className="flex items-center gap-1 text-[10px] text-muted-foreground/65 hover:text-muted-foreground/80 transition-colors px-1.5 py-0.5 rounded"
            >
              <Palette className="w-3 h-3" />
              <span className="max-w-[90px] truncate">{currentTheme.label}</span>
              <CaretDown className={`w-2.5 h-2.5 transition-transform ${themeOpen ? "rotate-180" : ""}`} />
            </button>
            {themeOpen && (
              <div className="absolute right-0 top-full mt-1 z-50 min-w-[180px] rounded-lg bg-popover ring-1 ring-border shadow-lg py-1 max-h-[260px] overflow-y-auto">
                {THEMES.filter((t) => t.kind === mode).map((t) => (
                  <button
                    key={t.id}
                    onClick={() => { onThemeChange(t.id as ThemeId); setThemeOpen(false); }}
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
      </div>
      <div className="overflow-x-auto overflow-y-auto max-h-[600px] min-w-0">
        <File
          file={file}
          options={{
            theme,
            themeType: mode,
            disableFileHeader: true,
          }}
        />
      </div>
      <button
        onClick={() => copy(content)}
        className="absolute bottom-3 right-3 z-10 p-1.5 rounded-md bg-card/80 ring-1 ring-border backdrop-blur-sm hover:bg-secondary transition-colors"
        title="Copy to clipboard"
      >
        {copied ? (
          <Check weight="bold" className="w-3.5 h-3.5 text-green-500" />
        ) : (
          <Copy className="w-3.5 h-3.5 text-muted-foreground/70" />
        )}
      </button>
    </div>
  );
}
