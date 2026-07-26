export function TreeLoadingSkeleton({ rows = 10 }: { rows?: number }) {
  return (
    <div className="p-3 space-y-1.5 animate-pulse">
      {Array.from({ length: rows }).map((_, i) => (
        <div
          key={i}
          className="h-3 bg-secondary rounded"
          style={{ width: `${60 + (i % 4) * 15}%`, marginLeft: `${(i % 3) * 12}px` }}
        />
      ))}
    </div>
  );
}
