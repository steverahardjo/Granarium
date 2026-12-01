import { useMemo, useEffect, useRef, useCallback } from "react";
import { marked } from "marked";
import { toast } from "../../lib/toast";
import "../../../styles/markdown.css";

marked.setOptions({
  gfm: true,
  breaks: false,
});

function buildCopyButton(): HTMLButtonElement {
  const btn = document.createElement("button");
  btn.className = "md-copy-btn";
  btn.setAttribute("aria-label", "Copy code");
  btn.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="13" height="13" rx="2" ry="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>`;
  return btn;
}

function buildCheckIcon(): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="color:#10b981"><polyline points="20 6 9 17 4 12"/></svg>`;
}

function buildCopyIcon(): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="13" height="13" rx="2" ry="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>`;
}

const COPY_RESET_DELAY = 2000;

export function MarkdownRenderer({ content }: { content: string }) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const copyTimersRef = useRef<Map<HTMLButtonElement, ReturnType<typeof setTimeout>>>(new Map());

  const html = useMemo(() => {
    try {
      return marked.parse(content) as string;
    } catch {
      return null;
    }
  }, [content]);

  const handleClick = useCallback((e: MouseEvent) => {
    const btn = (e.target as HTMLElement).closest(".md-copy-btn") as HTMLButtonElement | null;
    if (!btn) return;

    const wrapper = btn.closest(".md-code-block") as HTMLDivElement | null;
    if (!wrapper) return;

    const code = wrapper.querySelector("code");
    const text = code?.textContent ?? "";
    if (!text) return;

    navigator.clipboard.writeText(text).then(() => {
      btn.innerHTML = buildCheckIcon();
      btn.classList.add("md-copy-btn--copied");

      const existing = copyTimersRef.current.get(btn);
      if (existing) clearTimeout(existing);

      const timer = setTimeout(() => {
        btn.innerHTML = buildCopyIcon();
        btn.classList.remove("md-copy-btn--copied");
        copyTimersRef.current.delete(btn);
      }, COPY_RESET_DELAY);

      copyTimersRef.current.set(btn, timer);
      toast.success("Copied to clipboard");
    }).catch(() => {
      toast.error("Could not copy to clipboard");
    });
  }, []);

  useEffect(() => {
    const container = containerRef.current;
    if (!container || html === null) return;

    const pres = container.querySelectorAll("pre");
    pres.forEach((pre) => {
      if (pre.parentElement?.classList.contains("md-code-block")) return;

      const wrapper = document.createElement("div");
      wrapper.className = "md-code-block";

      const btn = buildCopyButton();
      wrapper.appendChild(btn);
      wrapper.appendChild(pre.cloneNode(true));

      pre.parentNode?.replaceChild(wrapper, pre);
    });

    container.addEventListener("click", handleClick);

    return () => {
      container.removeEventListener("click", handleClick);
      for (const timer of copyTimersRef.current.values()) {
        clearTimeout(timer);
      }
      copyTimersRef.current.clear();
    };
  }, [html, handleClick]);

  if (html === null) {
    return (
      <div className="text-red-400/70 text-sm">
        Failed to render markdown
      </div>
    );
  }

  return <div ref={containerRef} className="md-renderer" dangerouslySetInnerHTML={{ __html: html }} />;
}
