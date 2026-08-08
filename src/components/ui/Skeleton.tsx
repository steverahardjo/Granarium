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
