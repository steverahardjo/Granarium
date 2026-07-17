import { MagnifyingGlass, CaretRight } from "@phosphor-icons/react";

export function LandingPage({
  input,
  onInputChange,
  onSearch,
}: {
  input: string;
  onInputChange: (value: string) => void;
  onSearch: (e: React.FormEvent) => void;
}) {
  return (
    <div className="min-h-screen bg-background flex items-center justify-center">
      <div className="fluid-mesh-bg" />
      <div className="relative z-10 w-full max-w-lg px-6">
        <h1 className="text-3xl font-bold text-foreground tracking-tight mb-2">
          Granarium
        </h1>
        <p className="text-muted-foreground/85 text-sm mb-8">
          A hyper-performant, stylish frontend for GitHub repositories.
        </p>
        <form onSubmit={onSearch} className="flex gap-2">
          <div className="flex-1 relative">
            <MagnifyingGlass weight="bold" className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground/65" />
            <input
              type="text"
              value={input}
              onChange={(e) => onInputChange(e.target.value)}
              placeholder="owner/repo (e.g. facebook/react)"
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
      </div>
    </div>
  );
}
