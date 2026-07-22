import { MagnifyingGlass, CaretRight, CaretDown } from "@phosphor-icons/react";
import { useState, useCallback } from "react";

const PRESETS = [
  { label: "Small repo", value: "sindresorhus/got", description: "HTTP client" },
  { label: "Large repo", value: "facebook/react", description: "UI framework" },
  { label: "Large PR", value: "ghostty-org/ghostty/pull/12291", description: "Ghostty terminal" },
] as const;

export function LandingPage({
  input,
  onInputChange,
  onSearch,
}: {
  input: string;
  onInputChange: (value: string) => void;
  onSearch: (e: React.FormEvent) => void;
}) {
  const [presetsOpen, setPresetsOpen] = useState(false);

  const selectPreset = useCallback(
    (value: string) => {
      onInputChange(value);
      setPresetsOpen(false);
    },
    [onInputChange],
  );

  return (
    <div className="min-h-screen bg-background flex items-center justify-center">
      <div className="fluid-mesh-bg" />
      <div className="relative z-10 w-full max-w-xl px-6">
        <h1 className="text-3xl font-bold text-foreground tracking-tight mb-2">
          Granarium
        </h1>
        <p className="text-muted-foreground/85 text-sm mb-8">
          A hyper-performant, stylish frontend for GitHub repositories.
        </p>
        <form onSubmit={onSearch} className="flex gap-2 mb-3">
          <div className="flex-1 relative">
            <MagnifyingGlass weight="bold" className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground/65" />
            <input
              type="text"
              value={input}
              onChange={(e) => onInputChange(e.target.value)}
              placeholder="owner/repo or https://github.com/…"
              className="w-full bg-secondary border border-border rounded-xl pl-10 pr-4 py-3 text-sm text-foreground/85 placeholder:text-muted-foreground/60 focus:outline-none focus:border-input transition-all duration-500 ease-[cubic-bezier(0.32,0.72,0,1)]"
            />
          </div>
          <button
            type="submit"
            className="bg-muted hover:bg-muted border border-border rounded-xl px-4 py-3 text-muted-foreground hover:text-foreground/90 transition-all duration-500 ease-[cubic-bezier(0.32,0.72,0,1)]"
          >
            <CaretRight weight="bold" className="w-4 h-4" />
          </button>
        </form>

        <div className="relative">
          <button
            onClick={() => setPresetsOpen(!presetsOpen)}
            className="flex items-center gap-1.5 text-[11px] text-muted-foreground/50 hover:text-muted-foreground/70 transition-colors px-1"
            type="button"
          >
            <span className="uppercase tracking-[0.1em] font-medium">Quick open</span>
            <CaretDown
              weight="bold"
              className={`w-2.5 h-2.5 transition-transform ${presetsOpen ? "rotate-180" : ""}`}
            />
          </button>

          {presetsOpen && (
            <div className="absolute left-0 top-full mt-1 z-50 min-w-[280px] rounded-lg bg-popover ring-1 ring-border shadow-lg py-1">
              {PRESETS.map((p) => (
                <button
                  key={p.value}
                  onClick={() => selectPreset(p.value)}
                  className="w-full text-left px-3 py-2 transition-colors hover:bg-muted/50 group"
                  type="button"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-medium text-foreground/80 group-hover:text-foreground transition-colors">
                      {p.label}
                    </span>
                    <span className="text-[10px] text-muted-foreground/45 font-mono">
                      {p.description}
                    </span>
                  </div>
                  <span className="text-[10px] text-muted-foreground/50 font-mono truncate">
                    {p.value}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
