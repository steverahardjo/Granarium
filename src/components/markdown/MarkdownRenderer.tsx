import { useMemo } from "react";
import { marked } from "marked";
import "../../../styles/markdown.css";

marked.setOptions({
  gfm: true,
  breaks: false,
});

export function MarkdownRenderer({ content }: { content: string }) {
  const html = useMemo(() => {
    try {
      return marked.parse(content) as string;
    } catch {
      return null;
    }
  }, [content]);

  if (html === null) {
    return (
      <div className="text-red-400/70 text-sm">
        Failed to render markdown
      </div>
    );
  }

  return <div dangerouslySetInnerHTML={{ __html: html }} />;
}
