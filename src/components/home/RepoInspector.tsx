import { useLayoutEffect, useRef, useState } from "react";
import { CursorClick } from "@phosphor-icons/react";
import { RepoDetail } from "./RepoDetail";
import type { RepoEntry } from "../../lib/repoEntry";

/** Height of the sticky header plus a little breathing room, in px. */
const STICKY_TOP = 80;
const EDGE = 16;

/**
 * The dashboard's right-hand column: the detail card for the row the list is
 * pointing at, or a quiet placeholder so the column keeps its width either way.
 *
 * The card does not sit at a fixed top — it slides down so its first line is
 * level with the hovered row, then stays inside the viewport (it is clamped to
 * the space under the header and above the fold). Both the card and the column
 * are sticky, so scrolling keeps the pair aligned until the row leaves the top.
 */
export function RepoInspector({
  entry,
  row,
  onOpen,
}: {
  entry: RepoEntry | null;
  /** The list row to line the card up with. */
  row: HTMLElement | null;
  onOpen: (owner: string, repo: string) => void;
}) {
  const columnRef = useRef<HTMLDivElement>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const [offset, setOffset] = useState(0);

  useLayoutEffect(() => {
    const measure = () => {
      const column = columnRef.current;
      const card = cardRef.current;
      // Below lg the columns stack, so there is nothing to line up with.
      if (!column || !card || !entry || !row || !window.matchMedia("(min-width: 1024px)").matches) {
        setOffset(0);
        return;
      }
      const columnTop = column.getBoundingClientRect().top;
      const delta = row.getBoundingClientRect().top - columnTop;
      // Never let the card hang past the fold, even before the column sticks.
      const headroom =
        window.innerHeight - Math.max(columnTop, STICKY_TOP) - EDGE - card.offsetHeight;
      setOffset(Math.max(0, Math.min(delta, Math.max(0, headroom))));
    };

    measure();

    let frame = 0;
    const schedule = () => {
      if (frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        measure();
      });
    };
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    // The card grows when the language breakdown lands; re-clamp with it so the
    // row alignment does not go stale on content that arrives late.
    const observer = new ResizeObserver(schedule);
    if (cardRef.current) observer.observe(cardRef.current);
    return () => {
      if (frame) cancelAnimationFrame(frame);
      observer.disconnect();
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
    };
  }, [entry, row]);

  // Mobile: the card lands under the list, so bring it into view instead.
  useLayoutEffect(() => {
    if (!entry) return;
    if (window.matchMedia("(min-width: 1024px)").matches) return;
    columnRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [entry]);

  return (
    <div ref={columnRef} id="repo-inspector" className="lg:sticky lg:top-20">
      <div
        ref={cardRef}
        style={{ transform: offset ? `translateY(${offset}px)` : undefined }}
        className="transition-transform duration-200 ease-out motion-reduce:transition-none"
      >
        {entry ? (
          <RepoDetail
            key={entry.key}
            entry={entry}
            onOpen={() => onOpen(entry.owner, entry.repo)}
          />
        ) : (
          <div className="rounded-2xl border border-dashed border-border/70 px-4 py-10 text-center">
            <CursorClick
              weight="bold"
              className="mx-auto mb-2 h-5 w-5 text-muted-foreground/25"
            />
            <p className="text-xs text-muted-foreground/55">Hover a repository</p>
            <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground/35">
              Language, stars and cache age show up here.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
