import { useEffect, useState } from "react";
import { unified } from "unified";
import remarkParse from "remark-parse";
import remarkGfm from "remark-gfm";
import remarkRehype from "remark-rehype";
import rehypeRaw from "rehype-raw";
import rehypeSanitize from "rehype-sanitize";
import { toHtml } from "hast-util-to-html";

const mdStyles = `
.md-renderer h1 { font-size: 1.5rem; font-weight: 700; color: var(--foreground); margin: 1.5rem 0 0.75rem; line-height: 1.3; }
.md-renderer h2 { font-size: 1.25rem; font-weight: 600; color: var(--foreground); margin: 1.25rem 0 0.5rem; line-height: 1.35; }
.md-renderer h3 { font-size: 1.1rem; font-weight: 600; color: var(--foreground); margin: 1rem 0 0.5rem; line-height: 1.4; }
.md-renderer h4 { font-size: 1rem; font-weight: 600; color: var(--foreground); margin: 0.75rem 0 0.5rem; }
.md-renderer p { color: rgba(0, 0, 0, 0.75); margin: 0.5rem 0; line-height: 1.65; }
:root.dark .md-renderer p { color: rgba(255, 255, 255, 0.8); }
.md-renderer a { color: #60a5fa; text-decoration: none; }
.md-renderer a:hover { text-decoration: underline; }
.md-renderer strong { font-weight: 700; color: var(--foreground); }
.md-renderer code {
  font-family: var(--font-mono);
  font-size: 0.85em;
  background: var(--secondary);
  color: rgba(0, 0, 0, 0.75);
  padding: 0.15em 0.4em;
  border-radius: 0.3em;
}
:root.dark .md-renderer code { color: rgba(255, 255, 255, 0.8); }
.md-renderer pre {
  font-family: var(--font-mono);
  font-size: 0.85em;
  background: var(--card);
  border: 1px solid var(--border);
  border-radius: 0.5rem;
  padding: 1rem 1.25rem;
  overflow-x: auto;
  margin: 0.75rem 0;
}
.md-renderer pre code {
  background: transparent;
  padding: 0;
  font-size: inherit;
  color: inherit;
}
.md-renderer blockquote {
  border-left: 3px solid var(--border);
  padding: 0.25rem 0 0.25rem 1rem;
  margin: 0.5rem 0;
  color: var(--muted-foreground);
}
.md-renderer ul, .md-renderer ol { padding-left: 1.5rem; margin: 0.5rem 0; }
.md-renderer li { margin: 0.25rem 0; color: rgba(0, 0, 0, 0.75); line-height: 1.6; }
:root.dark .md-renderer li { color: rgba(255, 255, 255, 0.8); }
.md-renderer img { max-width: 100%; border-radius: 0.5rem; margin: 0.5rem 0; }
.md-renderer hr { border: none; border-top: 1px solid var(--border); margin: 1.5rem 0; }
.md-renderer table { width: 100%; border-collapse: collapse; margin: 0.5rem 0; font-size: 0.9em; }
.md-renderer th, .md-renderer td {
  border: 1px solid var(--border);
  padding: 0.5rem 0.75rem;
  text-align: left;
}
.md-renderer th { background: var(--secondary); color: var(--foreground); font-weight: 600; }
.md-renderer td { color: rgba(0, 0, 0, 0.75); }
:root.dark .md-renderer td { color: rgba(255, 255, 255, 0.8); }
`;

let pipelinePromise: Promise<Awaited<ReturnType<typeof getPipeline>>> | null = null;

async function getPipeline() {
  return unified()
    .use(remarkParse)
    .use(remarkGfm)
    .use(remarkRehype, { allowDangerousHtml: true })
    .use(rehypeRaw)
    .use(rehypeSanitize);
}

async function renderMarkdown(content: string): Promise<string> {
  if (!pipelinePromise) {
    pipelinePromise = getPipeline();
  }
  const pipeline = await pipelinePromise;
  const result = await pipeline.process(content);
  return toHtml(result.value);
}

export function MarkdownRenderer({ content }: { content: string }) {
  const [html, setHtml] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    renderMarkdown(content)
      .then((result) => {
        if (!cancelled) {
          setHtml(result);
          setLoading(false);
        }
      })
      .catch((e) => {
        if (!cancelled) {
          setError(e.message);
          setLoading(false);
        }
      });
    return () => { cancelled = true; };
  }, [content]);

  if (loading) {
    return (
      <div className="rounded-xl bg-card ring-1 ring-border p-6 animate-pulse space-y-3">
        <div className="h-5 bg-secondary rounded w-1/3" />
        <div className="h-3 bg-secondary rounded w-2/3" />
        <div className="h-3 bg-secondary rounded w-1/2" />
        <div className="h-3 bg-secondary rounded w-3/4" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-xl bg-red-400/[0.03] border border-red-400/10 p-4 text-red-400/70 text-sm">
        Failed to render markdown: {error}
      </div>
    );
  }

  return (
    <div className="md-renderer rounded-xl bg-card ring-1 ring-border p-6">
      <style>{mdStyles}</style>
      <div
        dangerouslySetInnerHTML={{ __html: html }}
      />
    </div>
  );
}
