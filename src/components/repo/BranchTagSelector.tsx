import { useEffect, useState, useRef } from "react";
import { GitBranch, Tag, CaretDown, Circle } from "@phosphor-icons/react";

type RefItem = {
  name: string;
  sha: string;
  kind: "branch" | "tag";
  protected?: boolean;
};

function useRefs(owner: string, repo: string) {
  const [branches, setBranches] = useState<RefItem[]>([]);
  const [tags, setTags] = useState<RefItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError(null);

    fetch(`/api/github/${owner}/${repo}/refs`, { signal: controller.signal })
      .then((r) => { if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.json(); })
      .then((d) => {
        if (controller.signal.aborted) return;
        setBranches(d.branches ?? []);
        setTags(d.tags ?? []);
        setLoading(false);
      })
      .catch((e) => {
        if (!controller.signal.aborted && e.name !== "AbortError") {
          setError(e.message); setLoading(false);
        }
      });

    return () => controller.abort();
  }, [owner, repo]);

  const all = [...branches, ...tags];
  return { branches, tags, all, loading, error };
}

export function BranchTagSelector({
  owner,
  repo,
  selectedRef,
  onSelect,
}: {
  owner: string;
  repo: string;
  selectedRef: string;
  onSelect: (ref: string) => void;
}) {
  const { branches, tags, loading } = useRefs(owner, repo);
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    if (open) document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, [open]);

  useEffect(() => {
    if (open) {
      const t = setTimeout(() => inputRef.current?.focus(), 50);
      return () => clearTimeout(t);
    }
  }, [open]);

  const selectedItem = [...branches, ...tags].find((r) => r.name === selectedRef);

  const q = search.toLowerCase();
  const filteredBranches = branches.filter((b) => b.name.toLowerCase().includes(q));
  const filteredTags = tags.filter((t) => t.name.toLowerCase().includes(q));

  return (
    <div ref={containerRef} className="relative">
      <button
        onClick={() => { setOpen(!open); setSearch(""); }}
        className="w-full flex items-center gap-2 bg-white/[0.04] hover:bg-white/[0.06] border border-white/[0.06] rounded-lg px-3 py-2 text-sm text-white/70 hover:text-white/85 transition-all duration-300 ease-[cubic-bezier(0.32,0.72,0,1)]"
      >
        {selectedItem?.kind === "tag" ? (
          <Tag weight="bold" className="w-3.5 h-3.5 text-white/35 shrink-0" />
        ) : (
          <GitBranch weight="bold" className="w-3.5 h-3.5 text-white/35 shrink-0" />
        )}
        <span className="truncate flex-1 text-left">{selectedRef || "select..."}</span>
        <CaretDown
          weight="bold"
          className={`w-3.5 h-3.5 text-white/25 shrink-0 transition-transform duration-300 ${open ? "rotate-180" : ""}`}
        />
      </button>

      {open && (
        <div className="absolute top-full left-0 right-0 mt-1 bg-[#0f0f0f] border border-white/[0.08] rounded-xl shadow-2xl shadow-black/50 backdrop-blur-xl z-50 overflow-hidden animate-fade-up">
          <div className="p-2">
            <input
              ref={inputRef}
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter branches & tags..."
              className="w-full bg-white/[0.04] border border-white/[0.05] rounded-lg px-2.5 py-1.5 text-xs text-white/60 placeholder:text-white/18 focus:outline-none focus:border-white/[0.12] transition-colors duration-300"
            />
          </div>
          <div className="max-h-[360px] overflow-y-auto">
            {loading && (
              <div className="p-3 space-y-1.5">
                {Array.from({ length: 5 }).map((_, i) => (
                  <div key={i} className="h-6 bg-white/[0.03] rounded animate-pulse" />
                ))}
              </div>
            )}

            {!loading && filteredBranches.length === 0 && filteredTags.length === 0 && (
              <p className="text-white/20 text-xs text-center py-6">No refs found</p>
            )}

            {filteredBranches.length > 0 && (
              <>
                <div className="px-3 py-1.5 text-[10px] font-semibold uppercase tracking-[0.1em] text-white/25">
                  Branches
                </div>
                {filteredBranches.map((b) => (
                  <button
                    key={b.name}
                    onClick={() => { onSelect(b.name); setOpen(false); }}
                    className={`w-full text-left flex items-center gap-2 px-3 py-1.5 text-[13px] transition-all duration-200 ${
                      selectedRef === b.name
                        ? "bg-white/[0.06] text-white/85"
                        : "text-white/50 hover:bg-white/[0.03] hover:text-white/70"
                    }`}
                  >
                    <GitBranch weight="bold" className="w-3.5 h-3.5 text-white/30 shrink-0" />
                    <span className="truncate flex-1">{b.name}</span>
                    {b.protected && (
                      <span className="text-[9px] uppercase tracking-[0.08em] text-white/15 shrink-0">protected</span>
                    )}
                    {selectedRef === b.name && (
                      <Circle weight="fill" className="w-1.5 h-1.5 text-white/50 shrink-0" />
                    )}
                  </button>
                ))}
              </>
            )}

            {filteredTags.length > 0 && (
              <>
                <div className="px-3 py-1.5 text-[10px] font-semibold uppercase tracking-[0.1em] text-white/25 mt-1">
                  Tags
                </div>
                {filteredTags.map((t) => (
                  <button
                    key={t.name}
                    onClick={() => { onSelect(t.name); setOpen(false); }}
                    className={`w-full text-left flex items-center gap-2 px-3 py-1.5 text-[13px] transition-all duration-200 ${
                      selectedRef === t.name
                        ? "bg-white/[0.06] text-white/85"
                        : "text-white/50 hover:bg-white/[0.03] hover:text-white/70"
                    }`}
                  >
                    <Tag weight="bold" className="w-3.5 h-3.5 text-white/30 shrink-0" />
                    <span className="truncate flex-1">{t.name}</span>
                    {selectedRef === t.name && (
                      <Circle weight="fill" className="w-1.5 h-1.5 text-white/50 shrink-0" />
                    )}
                  </button>
                ))}
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
