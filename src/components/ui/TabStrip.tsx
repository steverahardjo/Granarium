/**
 * Small segmented control used for local view switches (Repos / Presets,
 * Recently opened / Your repositories). Matches the list pages' state tabs.
 */
export function TabStrip<T extends string>({
  tabs,
  value,
  onChange,
  className = "",
}: {
  tabs: { id: T; label: string; count?: number | null }[];
  value: T;
  onChange: (id: T) => void;
  className?: string;
}) {
  return (
    <div
      role="tablist"
      className={`flex items-center gap-1 ${className}`}
    >
      {tabs.map((tab) => {
        const active = tab.id === value;
        return (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(tab.id)}
            className={`flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-medium transition-colors duration-300 ${
              active
                ? "bg-accent text-accent-foreground ring-1 ring-accent-foreground/10"
                : "text-muted-foreground/60 hover:text-muted-foreground hover:bg-muted"
            }`}
          >
            {tab.label}
            {typeof tab.count === "number" && tab.count > 0 && (
              <span className="text-[10px] font-mono tabular-nums text-muted-foreground/45">
                {tab.count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
