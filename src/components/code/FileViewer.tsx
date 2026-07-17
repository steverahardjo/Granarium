import { useEffect, useState, useRef } from "react";
import { createHighlighter, type Highlighter } from "shiki";
import { Code, CaretDown, Palette, Copy, Check } from "@phosphor-icons/react";

const THEMES = [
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

type ThemeId = (typeof THEMES)[number]["id"];

const codeViewerStyles = `
.code-viewer .shiki {
  padding: 1rem 1.25rem;
  font-family: var(--font-mono) !important;
  tab-size: 4;
  white-space: pre;
  counter-reset: step;
  counter-increment: step 0;
}
.code-viewer .shiki .line {
  min-height: 1.5rem;
  line-height: 1.5rem;
}
.code-viewer .shiki .line::before {
  content: counter(step);
  counter-increment: step;
  width: 2rem;
  margin-right: 1rem;
  display: inline-block;
  text-align: right;
  color: var(--muted-foreground);
  opacity: 0.3;
  font-variant-numeric: tabular-nums;
}`;

const LANG_MAP: Record<string, string> = {
  ts: "typescript", tsx: "tsx", js: "javascript", jsx: "jsx",
  css: "css", scss: "scss", html: "html", md: "markdown", mdx: "mdx",
  json: "json", yml: "yaml", yaml: "yaml", toml: "toml",
  rs: "rust", go: "go", py: "python", rb: "ruby", java: "java",
  c: "c", cpp: "cpp", h: "c", hpp: "cpp",
  sh: "bash", bash: "bash", zsh: "bash",
  sql: "sql", graphql: "graphql", vue: "vue", svelte: "svelte",
  xml: "xml", svg: "xml", dockerfile: "dockerfile",
};

function extensionToLang(filename: string): string | undefined {
  const lower = filename.toLowerCase();
  if (lower === "dockerfile") return "dockerfile";
  if (lower === "makefile") return "makefile";
  if (lower === "license") return "text";
  const ext = lower.split(".").pop();
  return ext ? LANG_MAP[ext] : undefined;
}

let highlighterPromise: Promise<Highlighter> | null = null;

function getHighlighter(): Promise<Highlighter> {
  if (!highlighterPromise) {
    highlighterPromise = createHighlighter({
      themes: THEMES.map((t) => t.id),
      langs: [
        "typescript", "tsx", "javascript", "jsx", "css", "html", "json",
        "yaml", "toml", "markdown", "mdx", "rust", "go", "python",
        "ruby", "java", "c", "cpp", "bash", "sql", "graphql",
        "vue", "svelte", "xml", "dockerfile", "shellscript",
      ],
    });
  }
  return highlighterPromise;
}

export function CodeViewer({
  content,
  filename,
  language: forcedLang,
  theme,
  onThemeChange,
}: {
  content: string;
  filename: string;
  language?: string;
  theme: ThemeId;
  onThemeChange: (theme: ThemeId) => void;
}) {
  const [html, setHtml] = useState("");
  const [highlighter, setHighlighter] = useState<Highlighter | null>(null);
  const [themeOpen, setThemeOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const themeRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    getHighlighter().then((h) => {
      setHighlighter(h);
    });
  }, []);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (themeRef.current && !themeRef.current.contains(e.target as Node)) {
        setThemeOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  useEffect(() => {
    if (!highlighter) return;
    const lang = forcedLang ?? extensionToLang(filename) ?? "text";
    try {
      const result = highlighter.codeToHtml(content, {
        lang: highlighter.getLoadedLanguages().includes(lang) ? lang : "text",
        theme,
      });
      setHtml(result);
    } catch {
      setHtml(`<pre>${escapeHtml(content)}</pre>`);
    }
  }, [content, filename, forcedLang, highlighter, theme]);

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(content);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {}
  }

  const lineCount = content.split("\n").length;
  const currentTheme = THEMES.find((t) => t.id === theme) ?? THEMES[0];

  if (!highlighter) {
    return (
      <div className="animate-pulse space-y-1 p-6">
        {Array.from({ length: 10 }).map((_, i) => (
          <div key={i} className="h-4 bg-secondary rounded" style={{ width: `${60 + (i % 4) * 15}%` }} />
        ))}
      </div>
    );
  }

  return (
    <div className="rounded-xl bg-card ring-1 ring-border overflow-hidden">
      <div className="flex items-center justify-between px-4 py-2 border-b border-border bg-secondary">
        <div className="flex items-center gap-2 text-xs text-muted-foreground/85">
          <Code weight="bold" className="w-3.5 h-3.5" />
          <span className="font-mono text-[11px]">{filename}</span>
        </div>
        <div className="flex items-center gap-2">
          <div ref={themeRef} className="relative">
            <button
              onClick={() => setThemeOpen(!themeOpen)}
              className="flex items-center gap-1 text-[10px] text-muted-foreground/55 hover:text-muted-foreground/80 transition-colors px-1.5 py-0.5 rounded"
            >
              <Palette className="w-3 h-3" />
              <span className="max-w-[90px] truncate">{currentTheme.label}</span>
              <CaretDown className={`w-2.5 h-2.5 transition-transform ${themeOpen ? "rotate-180" : ""}`} />
            </button>
            {themeOpen && (
              <div className="absolute right-0 top-full mt-1 z-50 min-w-[180px] rounded-lg bg-popover ring-1 ring-border shadow-lg py-1 max-h-[260px] overflow-y-auto">
                <div className="px-2 py-1 text-[9px] font-semibold text-muted-foreground/40 uppercase tracking-wider">
                  Dark
                </div>
                {THEMES.filter((t) => t.kind === "dark").map((t) => (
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
                <div className="px-2 py-1 text-[9px] font-semibold text-muted-foreground/40 uppercase tracking-wider border-t border-border mt-1 pt-2">
                  Light
                </div>
                {THEMES.filter((t) => t.kind === "light").map((t) => (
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
          <span className="text-[10px] text-muted-foreground/45 font-mono">
            {lineCount} {lineCount === 1 ? "line" : "lines"}
          </span>
        </div>
      </div>
      <div
        className="code-viewer overflow-x-auto overflow-y-auto max-h-[600px] min-w-0 text-[13px] leading-relaxed relative"
      >
        <style>{codeViewerStyles}</style>
        <div
          dangerouslySetInnerHTML={{ __html: html }}
        />
        <button
          onClick={handleCopy}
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
    </div>
  );
}

function escapeHtml(str: string): string {
  return str.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}
