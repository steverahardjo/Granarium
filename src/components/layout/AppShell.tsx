import { ArrowSquareOut, MagnifyingGlass, SignOut, Info } from "@phosphor-icons/react";
import type { ReactNode } from "react";
import { ThemeToggle } from "../ui/ThemeToggle";
import { RateLimitBadge } from "../ui/RateLimitBadge";
import { BrandMark, BrandWordmark } from "../brand/Brand";

export function AppShell({
  input,
  onInputChange,
  onSearch,
  theme,
  onToggleTheme,
  ghUrl,
  authUser,
  onLogout,
  onOpenCommands,
  onHome,
  showSearch = true,
  children,
}: {
  input: string;
  onInputChange: (value: string) => void;
  onSearch: (e: React.FormEvent) => void;
  theme: "dark" | "light";
  onToggleTheme: () => void;
  ghUrl: string;
  authUser: { login: string; avatar_url: string } | null;
  onLogout: () => void;
  onOpenCommands: () => void;
  /** Omitted on the dashboard, where the brand would link to the current page. */
  onHome?: () => void;
  /** The dashboard has its own hero search; the header drops its field there. */
  showSearch?: boolean;
  children?: ReactNode;
}) {
  return (
    <header className="sticky top-0 z-50 backdrop-blur-xl border-b border-border bg-background/80">
      <div className="max-w-screen-2xl mx-auto px-4 sm:px-6 py-2 sm:py-3 flex flex-wrap items-center gap-x-3 gap-y-2 sm:gap-x-4">
        {onHome ? (
          <a
            href="/"
            aria-label="Granarium home"
            title="Granarium home"
            onClick={(e) => {
              e.preventDefault();
              onHome();
            }}
            className="order-1 flex shrink-0 items-center gap-2 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <BrandMark className="w-6 h-6" />
            <BrandWordmark className="hidden sm:inline" />
          </a>
        ) : (
          <div className="order-1 flex shrink-0 items-center gap-2">
            <BrandMark className="w-6 h-6" />
            <BrandWordmark className="hidden sm:inline" />
          </div>
        )}
        {showSearch && (
          <form onSubmit={onSearch} className="order-2 flex items-center gap-2 flex-1 min-w-0 max-w-md">
            <MagnifyingGlass weight="bold" className="w-4 h-4 text-muted-foreground/65 shrink-0" />
            <input
              data-command-search
              type="text"
              value={input}
              onChange={(e) => onInputChange(e.target.value)}
              placeholder="owner/repo"
              className="bg-transparent border-none text-sm text-muted-foreground placeholder:text-muted-foreground/60 focus:outline-none focus:text-foreground/85 flex-1 min-w-0 transition-colors duration-300"
            />
          </form>
        )}
        {/* Below sm the row of nav chips moves to its own scrolling row so Code /
            Pull Requests / Issues / Network stay reachable on a phone. */}
        <div className="order-4 -mx-4 flex w-full min-w-0 items-center gap-1 overflow-x-auto px-4 pb-0.5 [scrollbar-width:none] sm:order-3 sm:mx-0 sm:w-auto sm:overflow-visible sm:px-0 sm:pb-0">
          {children}
        </div>
        <div className="order-3 ml-auto flex items-center gap-2 sm:order-4 sm:gap-3">
          <RateLimitBadge />
          {authUser && (
            <div className="flex items-center gap-2">
              <img
                src={authUser.avatar_url}
                alt={authUser.login}
                className="w-6 h-6 rounded-full ring-1 ring-border"
              />
              <span className="text-xs text-muted-foreground hidden sm:inline">
                {authUser.login}
              </span>
            </div>
          )}
          <a
            href={ghUrl}
            target="_blank"
            rel="noreferrer"
            className="text-muted-foreground/65 hover:text-muted-foreground transition-colors duration-300"
            title="Open on GitHub"
          >
            <ArrowSquareOut weight="bold" className="w-4 h-4" />
          </a>
          <button
            onClick={onOpenCommands}
            className="text-muted-foreground/65 hover:text-muted-foreground transition-colors duration-300"
            title="Keyboard commands (Esc then :)"
          >
            <Info weight="bold" className="w-4 h-4" />
          </button>
          <ThemeToggle theme={theme} onToggle={onToggleTheme} />
          {authUser && (
            <button
              onClick={onLogout}
              className="text-muted-foreground/65 hover:text-muted-foreground transition-colors duration-300"
              title="Logout"
            >
              <SignOut weight="bold" className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
