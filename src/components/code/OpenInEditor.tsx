import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ArrowSquareOut, CaretDown, Check, Copy } from "@phosphor-icons/react";
import { useCopyToClipboard } from "./hooks/useCopyToClipboard";
import {
  EDITOR_TARGETS,
  buildEditorUrl,
  buildNvimCommand,
  buildRelativeReference,
  readRepoRoot,
  resolveLocalPath,
  writeRepoRoot,
} from "../../lib/editorLinks";

/**
 * "Open in editor" control for the file viewer toolbar.
 *
 * Deep links can only work when the editor's URL handler is installed *and* the
 * browser knows where the repo lives locally, so the popover asks for that root
 * once (localStorage) and offers a copy-command fallback for Neovim.
 */
export function OpenInEditor({
  owner,
  repo,
  filePath,
  line = 1,
}: {
  owner: string;
  repo: string;
  filePath: string;
  line?: number;
}) {
  const [open, setOpen] = useState(false);
  const [root, setRoot] = useState(() => readRepoRoot());
  const [panel, setPanel] = useState<{ top: number; right: number; maxHeight: number } | null>(null);
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const lastPlacement = useRef<string>("");
  const { copied, copy } = useCopyToClipboard();

  useEffect(() => {
    if (!open) {
      setPanel(null);
      return;
    }

    // Align to the viewer's right edge, not this button's — the expand control
    // sits after it, which would leave a gap. `fixed` keeps the panel out of the
    // card's `overflow-hidden` so a short file cannot clip it.
    const place = () => {
      const anchor = wrapRef.current;
      if (!anchor) return;
      const frame = anchor.closest("[data-viewer-frame]");
      const rect = (frame ?? anchor).getBoundingClientRect();
      const buttonRect = anchor.getBoundingClientRect();
      const below = buttonRect.bottom + 6;
      const spaceBelow = window.innerHeight - below - 8;
      const spaceAbove = buttonRect.top - 14;
      // Stay under the toolbar and scroll the menu when space is tight; only flip
      // above when there is barely room below.
      const placeBelow = spaceBelow >= 180 || spaceBelow >= spaceAbove;
      const next = {
        top: Math.round(placeBelow ? below : Math.max(8, window.innerHeight - 8 - Math.min(spaceAbove, 360))),
        right: Math.round(Math.max(8, window.innerWidth - rect.right + 8)),
        maxHeight: Math.round(Math.max(160, placeBelow ? spaceBelow : spaceAbove)),
      };
      const key = `${next.top}:${next.right}:${next.maxHeight}`;
      if (key === lastPlacement.current) return;
      lastPlacement.current = key;
      setPanel(next);
    };

    const onPointerDown = (e: MouseEvent) => {
      if (!wrapRef.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };

    // The repo page keeps shifting while its metadata, tree and commit bar load,
    // so re-anchor every frame while the menu is open instead of trusting the
    // layout that happens to exist at open time.
    let raf = 0;
    const loop = () => {
      place();
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, true);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
      cancelAnimationFrame(raf);
      lastPlacement.current = "";
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", place, true);
    };
  }, [open]);

  const absolutePath = resolveLocalPath(root, repo, filePath);
  const relativeReference = buildRelativeReference(owner, repo, filePath, line);

  return (
    <div ref={wrapRef}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="menu"
        aria-expanded={open}
        className="flex items-center gap-1 rounded-md px-1.5 py-1 text-muted-foreground/60 hover:text-foreground/85 hover:bg-muted transition-colors duration-300"
        title="Open in editor"
      >
        <ArrowSquareOut weight="bold" className="w-3.5 h-3.5" />
        <CaretDown weight="bold" className="w-2.5 h-2.5 opacity-60" />
      </button>

      {open &&
        createPortal(
        <div
          ref={menuRef}
          role="menu"
          style={
            panel
              ? {
                  position: "fixed",
                  top: panel.top,
                  right: panel.right,
                  maxHeight: panel.maxHeight,
                }
              : undefined
          }
          className={`${panel ? "" : "invisible "}z-50 w-[280px] overflow-y-auto rounded-xl bg-popover p-2 text-xs ring-1 ring-border shadow-lg`}
        >
          <label className="block px-1 pb-1 text-[10px] uppercase tracking-[0.12em] text-muted-foreground/45">
            Local repo root
          </label>
          <input
            value={root}
            onChange={(e) => {
              setRoot(e.target.value);
              writeRepoRoot(e.target.value);
            }}
            placeholder="/home/you/Documents/Projects"
            spellCheck={false}
            className="mb-2 w-full rounded-lg border border-border bg-background px-2 py-1.5 font-mono text-[11px] text-foreground/80 placeholder:text-muted-foreground/35 focus:outline-none focus:border-input"
          />

          <p className="mb-2 break-all px-1 font-mono text-[10px] text-muted-foreground/45">
            {absolutePath || "Set a root to enable deep links"}
          </p>

          <div className="space-y-0.5">
            {EDITOR_TARGETS.filter((t) => t.link).map((target) => {
              const url = buildEditorUrl(target.id, absolutePath, line);
              const disabled = !url;
              return (
                <a
                  key={target.id}
                  role="menuitem"
                  href={url ?? undefined}
                  aria-disabled={disabled}
                  onClick={(e) => {
                    if (disabled) e.preventDefault();
                    else setOpen(false);
                  }}
                  className={`flex items-center justify-between rounded-lg px-2 py-1.5 transition-colors ${
                    disabled
                      ? "cursor-not-allowed text-muted-foreground/30"
                      : "text-foreground/75 hover:bg-muted hover:text-foreground"
                  }`}
                >
                  <span>{target.label}</span>
                  <span className="font-mono text-[10px] text-muted-foreground/40">
                    {target.id}://
                  </span>
                </a>
              );
            })}

            <button
              type="button"
              role="menuitem"
              onClick={() => copy(absolutePath ? buildNvimCommand(absolutePath, line) : relativeReference)}
              className="flex w-full items-center justify-between rounded-lg px-2 py-1.5 text-left text-foreground/75 hover:bg-muted hover:text-foreground transition-colors"
            >
              <span>Neovim command</span>
              {copied ? (
                <Check weight="bold" className="w-3 h-3 text-green-500" />
              ) : (
                <Copy weight="bold" className="w-3 h-3 text-muted-foreground/40" />
              )}
            </button>

            <button
              type="button"
              role="menuitem"
              onClick={() => copy(relativeReference)}
              className="flex w-full items-center justify-between rounded-lg px-2 py-1.5 text-left text-foreground/75 hover:bg-muted hover:text-foreground transition-colors"
            >
              <span>Copy {`owner/repo:path`}</span>
              <Copy weight="bold" className="w-3 h-3 text-muted-foreground/40" />
            </button>
          </div>

          <p className="mt-2 border-t border-border/60 px-1 pt-1.5 text-[10px] leading-relaxed text-muted-foreground/40">
            Deep links need the editor&apos;s URL handler installed. Neovim has no scheme, so it
            is copy-only.
          </p>
        </div>,
        document.body,
      )}
    </div>
  );
}
