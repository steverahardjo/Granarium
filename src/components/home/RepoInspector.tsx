import { useEffect, useRef } from "react";
import { CursorClick } from "@phosphor-icons/react";
import { RepoDetail } from "./RepoDetail";
import type { RepoEntry } from "../../lib/repoEntry";

/**
 * The dashboard's right-hand column: the detail card for the row the list is
 * pointing at, or a quiet placeholder so the column keeps its width either way.
 * Sticky, so the card follows the pointer down a long list.
 */
export function RepoInspector({
  entry,
  onOpen,
}: {
  entry: RepoEntry | null;
  onOpen: (owner: string, repo: string) => void;
}) {
  const ref = useRef<HTMLDivElement>(null);

  // Below lg the columns stack, so the card lands under the list — bring it into
  // view when an entry arrives, otherwise a tap looks like it did nothing.
  useEffect(() => {
    if (!entry) return;
    if (!window.matchMedia("(max-width: 1023px)").matches) return;
    ref.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [entry]);

  return (
    <div
      ref={ref}
      id="repo-inspector"
      className="lg:sticky lg:top-20 lg:max-h-[calc(100vh-6rem)] lg:overflow-y-auto"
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
  );
}
