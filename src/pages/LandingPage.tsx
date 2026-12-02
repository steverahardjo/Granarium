import { MagnifyingGlass, CaretRight } from "@phosphor-icons/react";
import { useState, useCallback } from "react";
import { TabStrip } from "../components/ui/TabStrip";
import { CachedRepos } from "../components/repo/CachedRepos";
import { useCachedRepos } from "../lib/hooks/useCachedRepos";

const PRESETS = [
  { label: "Small repo", value: "sindresorhus/got", description: "HTTP client" },
  { label: "Large repo", value: "facebook/react", description: "UI framework" },
  { label: "Large PR", value: "ghostty-org/ghostty/pull/12291", description: "Ghostty terminal" },
] as const;

type LandingTab = "repos" | "presets";

export function LandingPage({
  input,
  onInputChange,
  onSearch,
  onNavigateRepo,
}: {
  input: string;
  onInputChange: (value: string) => void;
  onSearch: (e: React.FormEvent) => void;
  onNavigateRepo: (owner: string, repo: string) => void;
}) {
  const { repos } = useCachedRepos();
  const [tab, setTab] = useState<LandingTab | null>(null);

  // Default to the shortcuts when this browser has history, presets otherwise.
  const activeTab: LandingTab = tab ?? (repos && repos.length > 0 ? "repos" : "presets");

  const selectPreset = useCallback(
    (value: string) => {
      onInputChange(value);
    },
    [onInputChange],
  );

  return (
    <div className="min-h-screen bg-background flex items-center justify-center">
      <div className="fluid-mesh-bg" />
      <div className="relative z-10 w-full max-w-xl px-6 py-16">
        <h1 className="text-3xl font-bold text-foreground tracking-tight mb-2">
          Granarium
        </h1>
        <p className="text-muted-foreground/85 text-sm mb-8">
          A hyper-performant, stylish frontend for GitHub repositories.
        </p>
        <form onSubmit={onSearch} className="flex gap-2 mb-6">
          <div className="flex-1 relative">
            <MagnifyingGlass weight="bold" className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground/65" />
            <input
              type="text"
              value={input}
              onChange={(e) => onInputChange(e.target.value)}
              placeholder="owner/repo or https://github.com/…"
              aria-label="Repository to open"
              className="w-full bg-secondary border border-border rounded-xl pl-10 pr-4 py-3 text-sm text-foreground/85 placeholder:text-muted-foreground/60 focus:outline-none focus:border-input transition-all duration-500 ease-[cubic-bezier(0.32,0.72,0,1)]"
            />
          </div>
          <button
            type="submit"
            aria-label="Open repository"
            className="bg-muted hover:bg-muted border border-border rounded-xl px-4 py-3 text-muted-foreground hover:text-foreground/90 transition-all duration-500 ease-[cubic-bezier(0.32,0.72,0,1)]"
          >
            <CaretRight weight="bold" className="w-4 h-4" />
          </button>
        </form>

        <TabStrip
          className="mb-2"
          value={activeTab}
          onChange={setTab}
          tabs={[
            { id: "repos", label: "Repos", count: repos?.length ?? null },
            { id: "presets", label: "Presets" },
          ]}
        />

        {activeTab === "repos" ? (
          <CachedRepos repos={repos} onOpen={onNavigateRepo} className="animate-fade-up" />
        ) : (
          <ul className="space-y-1 animate-fade-up">
            {PRESETS.map((preset) => (
              <li key={preset.value}>
                <button
                  type="button"
                  onClick={() => selectPreset(preset.value)}
                  className="w-full rounded-xl border border-border bg-card px-4 py-2.5 text-left transition-colors duration-300 hover:bg-secondary"
                >
                  <span className="flex items-center justify-between gap-3">
                    <span className="text-xs font-medium text-foreground/80">
                      {preset.label}
                    </span>
                    <span className="text-[10px] font-mono text-muted-foreground/45">
                      {preset.description}
                    </span>
                  </span>
                  <span className="mt-0.5 block truncate text-[11px] font-mono text-muted-foreground/50">
                    {preset.value}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
