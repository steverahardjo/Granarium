import { GitFork, ArrowLeft } from "@phosphor-icons/react";

export function NotFoundPage({
  owner,
  repo,
  onBack,
  onSearch,
}: {
  owner: string;
  repo: string;
  onBack: () => void;
  onSearch: () => void;
}) {
  return (
    <div className="min-h-screen bg-background flex items-center justify-center">
      <div className="fluid-mesh-bg" />
      <div className="relative z-10 w-full max-w-md px-6 text-center">
        <div className="rounded-[1.25rem] bg-white/[0.02] ring-1 ring-white/[0.04] p-[1px] mb-8">
          <div className="rounded-[calc(1.25rem-1px)] bg-[#080808] p-8">
            <div className="w-14 h-14 rounded-2xl bg-white/[0.03] ring-1 ring-white/[0.05] flex items-center justify-center mx-auto mb-5">
              <GitFork weight="bold" className="w-6 h-6 text-white/15" />
            </div>
            <h1 className="text-lg font-semibold text-white/60 mb-2">Repository not found</h1>
            <p className="text-sm text-white/30 leading-relaxed">
              <span className="text-white/50 font-mono">{owner}/{repo}</span>{" "}
              doesn't exist or is private. Double-check the name and try again.
            </p>
          </div>
        </div>

        <div className="flex items-center justify-center gap-3">
          <button
            onClick={onBack}
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/[0.04] border border-white/[0.06] text-sm text-white/50 hover:text-white/70 hover:bg-white/[0.06] transition-all duration-500 ease-[cubic-bezier(0.32,0.72,0,1)]"
          >
            <ArrowLeft weight="bold" className="w-4 h-4" />
            Go back
          </button>
          <button
            onClick={onSearch}
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/[0.04] border border-white/[0.06] text-sm text-white/50 hover:text-white/70 hover:bg-white/[0.06] transition-all duration-500 ease-[cubic-bezier(0.32,0.72,0,1)]"
          >
            Search another repo
          </button>
        </div>
      </div>
    </div>
  );
}
