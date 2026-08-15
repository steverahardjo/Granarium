import { Sun, Moon } from "@phosphor-icons/react";
import { cn } from "../../lib/utils";

export function ThemeToggle({
  theme,
  onToggle,
  className,
}: {
  theme: "dark" | "light";
  onToggle: () => void;
  className?: string;
}) {
  return (
    <button
      onClick={onToggle}
      className={cn(
        "text-muted-foreground/65 hover:text-muted-foreground transition-colors duration-300",
        className,
      )}
      title={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
    >
      {theme === "dark" ? (
        <Sun weight="bold" className="w-4 h-4" />
      ) : (
        <Moon weight="bold" className="w-4 h-4" />
      )}
    </button>
  );
}
