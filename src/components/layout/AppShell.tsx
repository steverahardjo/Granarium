import { Sun, Moon, ArrowSquareOut, MagnifyingGlass, SignOut, Info } from "@phosphor-icons/react";
import type { ReactNode } from "react";

export function AppShell({
  input,
  onInputChange,
  onSearch,
  theme,
  onToggleTheme,
  ghUrl,
  authUser,
  onLogout,
  onOpenGuide,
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
  onOpenGuide: () => void;
  children?: ReactNode;
}) {
  return (
    <header className="sticky top-0 z-50 backdrop-blur-xl border-b border-border bg-background/80">
      <div className="max-w-screen-2xl mx-auto px-6 py-3 flex items-center gap-4">
        <form onSubmit={onSearch} className="flex items-center gap-2 flex-1 max-w-md">
          <MagnifyingGlass weight="bold" className="w-4 h-4 text-muted-foreground/65 shrink-0" />
          <input
            type="text"
            value={input}
            onChange={(e) => onInputChange(e.target.value)}
            placeholder="owner/repo"
            className="bg-transparent border-none text-sm text-muted-foreground placeholder:text-muted-foreground/60 focus:outline-none focus:text-foreground/85 flex-1 min-w-0 transition-colors duration-300"
          />
        </form>
        <div className="flex items-center gap-1">
          {children}
        </div>
        <div className="flex items-center gap-3 ml-auto">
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
            onClick={onOpenGuide}
            className="text-muted-foreground/65 hover:text-muted-foreground transition-colors duration-300"
            title="Keyboard shortcuts (Esc)"
          >
            <Info weight="bold" className="w-4 h-4" />
          </button>
          <button
            onClick={onToggleTheme}
            className="text-muted-foreground/65 hover:text-muted-foreground transition-colors duration-300"
            title="Toggle theme"
          >
            {theme === "dark" ? (
              <Sun weight="bold" className="w-4 h-4" />
            ) : (
              <Moon weight="bold" className="w-4 h-4" />
            )}
          </button>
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
