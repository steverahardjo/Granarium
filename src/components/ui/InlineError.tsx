import { cn } from "../../lib/utils";

export function InlineError({
  message,
  className,
}: {
  message: string;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "rounded-xl bg-red-400/[0.04] border border-red-400/10 p-4 text-sm text-red-400/80",
        className,
      )}
    >
      {message}
    </div>
  );
}
