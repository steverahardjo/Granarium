export function LoadingSkeleton() {
  return (
    <div className="space-y-4 animate-pulse">
      <div className="rounded-xl bg-card ring-1 ring-border p-5 space-y-3">
        <div className="h-5 bg-secondary rounded w-3/4" />
        <div className="h-3 bg-secondary rounded w-1/2" />
        <div className="h-3 bg-secondary rounded w-1/3" />
      </div>
      {Array.from({ length: 4 }).map((_, i) => (
        <div key={i} className="rounded-xl bg-card ring-1 ring-border p-4">
          <div className="h-3 bg-secondary rounded w-1/3 mb-3" />
          <div className="space-y-2">
            <div className="h-3 bg-secondary rounded w-full" />
            <div className="h-3 bg-secondary rounded w-5/6" />
            <div className="h-3 bg-secondary rounded w-2/3" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function ErrorBanner({ error }: { error: string }) {
  return (
    <div className="rounded-xl bg-red-400/[0.04] border border-red-400/10 p-4 text-sm text-red-400/80">
      {error}
    </div>
  );
}
