import { cn } from "../../lib/utils";

export function Skeleton({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn("animate-pulse rounded-md bg-secondary/50", className)}
      {...props}
    />
  );
}

export function SkeletonBar({ width, className }: { width?: string; className?: string }) {
  return <Skeleton className={cn("h-3 rounded", width ?? "w-full", className)} />;
}

export function SkeletonCard({ className, children }: { className?: string; children?: React.ReactNode }) {
  return (
    <div className={cn("rounded-xl bg-card/60 border border-border/30 p-4 space-y-3", className)}>
      {children ?? (
        <>
          <Skeleton className="h-4 w-3/5" />
          <Skeleton className="h-3 w-full" />
          <Skeleton className="h-3 w-4/5" />
        </>
      )}
    </div>
  );
}

export function SkeletonLineGroup({ count, className }: { count: number; className?: string }) {
  return (
    <div className={cn("space-y-2", className)}>
      {Array.from({ length: count }).map((_, i) => (
        <SkeletonBar
          key={i}
          width={i === count - 1 ? "w-3/5" : i % 3 === 0 ? "w-full" : i % 3 === 1 ? "w-4/5" : "w-2/5"}
        />
      ))}
    </div>
  );
}

export function SkeletonCode({ lines = 8, className }: { lines?: number; className?: string }) {
  return (
    <div className={cn("rounded-xl bg-card ring-1 ring-border p-8 animate-pulse space-y-3", className)}>
      <div className="h-4 bg-secondary rounded w-1/3 mb-4" />
      {Array.from({ length: lines }).map((_, i) => (
        <div key={i} className="h-3 bg-secondary rounded" style={{ width: `${50 + (i % 5) * 10}%` }} />
      ))}
    </div>
  );
}

export function SkeletonRepoHeader() {
  return (
    <div className="rounded-[1.25rem] bg-card p-8 animate-pulse">
      <div className="h-8 bg-secondary rounded w-1/3 mb-4" />
      <div className="h-4 bg-secondary rounded w-2/3 mb-6" />
      <div className="flex gap-6">
        <div className="h-4 bg-secondary rounded w-20" />
        <div className="h-4 bg-secondary rounded w-20" />
        <div className="h-4 bg-secondary rounded w-20" />
      </div>
    </div>
  );
}
