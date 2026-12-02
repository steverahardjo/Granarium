import { useEffect, useMemo, useRef, useState } from "react";
import {
  CaretRight,
  ClockCounterClockwise,
  Lock,
  MagnifyingGlass,
  User,
} from "@phosphor-icons/react";

/** One candidate for the quick-open box. Built by the page, never fetched here. */
export interface QuickOpenEntry {
  owner: string;
  repo: string;
  fullName: string;
  /** Where the entry came from, so the row can say so without words. */
  source: "cached" | "yours";
  isPrivate?: boolean;
}

const MAX_MATCHES = 6;

/**
 * `repo`/`full_name` prefix first, then owner prefix, then any substring. Exact
 * names win so typing `react` does not put `react-dom` above it.
 */
function rank(entries: QuickOpenEntry[], query: string): QuickOpenEntry[] {
  const q = query.trim().toLowerCase();
  if (q.length === 0) return [];

  const scored: { entry: QuickOpenEntry; score: number }[] = [];
  for (const entry of entries) {
    const full = entry.fullName.toLowerCase();
    const name = entry.repo.toLowerCase();
    const owner = entry.owner.toLowerCase();

    let score = -1;
    if (full === q || name === q) score = 0;
    else if (name.startsWith(q)) score = 1;
    else if (full.startsWith(q)) score = 2;
    else if (owner.startsWith(q)) score = 3;
    else if (full.includes(q)) score = 4;
    if (score < 0) continue;
    scored.push({ entry, score });
  }

  return scored
    .sort((a, b) => a.score - b.score || a.entry.fullName.length - b.entry.fullName.length)
    .slice(0, MAX_MATCHES)
    .map((hit) => hit.entry);
}

/**
 * The dashboard's quick-open field. The suggestion panel is fed by what the page
 * already holds — the IndexedDB repo index and the viewer's own repo list — so
 * typing costs no request. Kept deliberately plain (one hairline panel, tiny
 * rows, no dividers or headings) so it does not read like the repo-page lists.
 */
export function QuickOpen({
  value,
  onChange,
  onSubmit,
  entries,
  onOpen,
  onFocus,
}: {
  value: string;
  onChange: (value: string) => void;
  onSubmit: (e: React.FormEvent) => void;
  entries: QuickOpenEntry[];
  onOpen: (owner: string, repo: string) => void;
  /** Fired the first time the field is engaged, so the page can fetch its sources. */
  onFocus?: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const inputRef = useRef<HTMLInputElement>(null);

  const matches = useMemo(() => rank(entries, value), [entries, value]);
  const listVisible = open && matches.length > 0;

  useEffect(() => {
    setActive(-1);
  }, [value]);

  const select = (entry: QuickOpenEntry) => {
    setOpen(false);
    onChange(entry.fullName);
    onOpen(entry.owner, entry.repo);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!listVisible) {
      if (e.key === "ArrowDown" && matches.length > 0) {
        e.preventDefault();
        setOpen(true);
        setActive(0);
      }
      return;
    }
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive((i) => (i + 1) % matches.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((i) => (i <= 0 ? matches.length - 1 : i - 1));
    } else if (e.key === "Enter") {
      const entry = matches[active] ?? matches[0];
      if (entry) {
        e.preventDefault();
        select(entry);
      }
    } else if (e.key === "Escape") {
      e.preventDefault();
      setOpen(false);
    }
  };

  return (
    // The panel escapes the form, so the form itself has to sit above the
    // sections that follow it (they paint later in DOM order).
    <form onSubmit={onSubmit} className="relative z-20 flex gap-2 animate-fade-up">
      <div className="relative flex-1">
        <MagnifyingGlass
          weight="bold"
          className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground/65"
        />
        <input
          ref={inputRef}
          data-command-search
          type="text"
          value={value}
          onChange={(e) => {
            onChange(e.target.value);
            setOpen(true);
          }}
          onFocus={() => {
            setOpen(true);
            onFocus?.();
          }}
          onBlur={() => setOpen(false)}
          onKeyDown={handleKeyDown}
          placeholder="owner/repo or https://github.com/…"
          aria-label="Repository to open"
          aria-autocomplete="list"
          aria-expanded={listVisible}
          role="combobox"
          aria-controls="quick-open-matches"
          aria-activedescendant={
            listVisible && active >= 0 ? `quick-open-match-${active}` : undefined
          }
          className="w-full bg-secondary border border-border rounded-xl pl-10 pr-4 py-2.5 text-sm text-foreground/85 placeholder:text-muted-foreground/60 focus:outline-none focus:border-input transition-all duration-500 ease-[cubic-bezier(0.32,0.72,0,1)]"
        />

        {listVisible && (
          <ul
            id="quick-open-matches"
            role="listbox"
            aria-label="Matching repositories"
            className="absolute left-0 right-0 top-full z-30 mt-1.5 overflow-hidden rounded-xl border border-border bg-card py-1 shadow-[0_18px_50px_-28px_rgba(0,0,0,0.85)]"
          >
            {matches.map((entry, index) => (
              <li key={`${entry.source}:${entry.fullName}`} role="option" aria-selected={index === active}>
                <button
                  type="button"
                  id={`quick-open-match-${index}`}
                  // Keep the focus in the input so blur does not close the panel
                  // before the click lands.
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => select(entry)}
                  onMouseEnter={() => setActive(index)}
                  className={`flex w-full items-center gap-2 px-3 py-1 text-left transition-colors duration-200 ${
                    index === active ? "bg-secondary" : ""
                  }`}
                >
                  {entry.isPrivate ? (
                    <Lock weight="bold" className="w-3 h-3 shrink-0 text-muted-foreground/40" />
                  ) : (
                    <span aria-hidden className="w-3 shrink-0" />
                  )}
                  <span className="min-w-0 flex-1 truncate font-mono text-[11px] leading-4">
                    <span className={index === active ? "text-muted-foreground/70" : "text-muted-foreground/45"}>
                      {entry.owner}/
                    </span>
                    <span className={index === active ? "text-foreground" : "text-foreground/75"}>
                      {entry.repo}
                    </span>
                  </span>
                  <span
                    className="shrink-0 text-muted-foreground/35"
                    title={entry.source === "cached" ? "Cached in this browser" : "Your repository"}
                  >
                    {entry.source === "cached" ? (
                      <ClockCounterClockwise weight="bold" className="w-3 h-3" />
                    ) : (
                      <User weight="bold" className="w-3 h-3" />
                    )}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <button
        type="submit"
        aria-label="Open repository"
        className="bg-muted border border-border rounded-xl px-4 py-2.5 text-muted-foreground hover:text-foreground/90 transition-all duration-500 ease-[cubic-bezier(0.32,0.72,0,1)]"
      >
        <CaretRight weight="bold" className="w-4 h-4" />
      </button>
    </form>
  );
}
