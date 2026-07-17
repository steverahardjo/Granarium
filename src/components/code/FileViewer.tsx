import { useEffect, useState } from "react";
import { createHighlighter, type Highlighter } from "shiki";
import { Code } from "@phosphor-icons/react";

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
      themes: ["github-dark-default", "github-light-default"],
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
}: {
  content: string;
  filename: string;
  language?: string;
}) {
  const [html, setHtml] = useState("");
  const [highlighter, setHighlighter] = useState<Highlighter | null>(null);

  useEffect(() => {
    getHighlighter().then((h) => {
      setHighlighter(h);
    });
  }, []);

  useEffect(() => {
    if (!highlighter) return;
    const lang = forcedLang ?? extensionToLang(filename) ?? "text";
    const theme = document.documentElement.classList.contains("dark")
      ? "github-dark-default"
      : "github-light-default";
    try {
      const result = highlighter.codeToHtml(content, {
        lang: highlighter.getLoadedLanguages().includes(lang) ? lang : "text",
        theme,
      });
      setHtml(result);
    } catch {
      setHtml(`<pre>${escapeHtml(content)}</pre>`);
    }
  }, [content, filename, forcedLang, highlighter]);

  const lineCount = content.split("\n").length;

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
        <span className="text-[10px] text-muted-foreground/45 font-mono">
          {lineCount} {lineCount === 1 ? "line" : "lines"}
        </span>
      </div>
      <div
        className="overflow-auto max-h-[600px] text-[13px] leading-relaxed [&_.shiki]:!bg-card"
        dangerouslySetInnerHTML={{ __html: html }}
      />
    </div>
  );
}

function escapeHtml(str: string): string {
  return str.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}
