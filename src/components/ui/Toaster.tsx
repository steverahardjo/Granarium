import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { CheckCircle, Info, WarningCircle, X } from "@phosphor-icons/react";
import {
  dismissToast,
  getToasts,
  subscribeToasts,
  type ToastItem,
  type ToastTone,
} from "../../lib/toast";

const TONE_ICON: Record<ToastTone, typeof Info> = {
  info: Info,
  success: CheckCircle,
  error: WarningCircle,
};

const TONE_COLOR: Record<ToastTone, string> = {
  info: "text-foreground/45",
  success: "text-emerald-400/85",
  error: "text-red-400/85",
};

function ToastRow({ item }: { item: ToastItem }) {
  const [paused, setPaused] = useState(false);
  const remainingRef = useRef(item.durationMs);
  const startedAtRef = useRef(0);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (item.durationMs <= 0 || paused) return;

    startedAtRef.current = Date.now();
    timerRef.current = setTimeout(() => dismissToast(item.id), remainingRef.current);

    return () => {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
        timerRef.current = null;
      }
      remainingRef.current = Math.max(
        0,
        remainingRef.current - (Date.now() - startedAtRef.current),
      );
    };
  }, [paused, item.id, item.durationMs]);

  const Icon = TONE_ICON[item.tone];

  return (
    <div
      role="status"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      className="pointer-events-auto flex w-full items-start gap-2.5 rounded-xl bg-transparent px-3.5 py-2.5 pr-2 ring-1 ring-border-strong backdrop-blur-xl shadow-[0_10px_30px_-14px_rgba(0,0,0,0.6)] animate-fade-up"
    >
      <Icon
        weight="bold"
        className={`mt-[1px] w-3.5 h-3.5 shrink-0 ${TONE_COLOR[item.tone]}`}
      />
      <div className="min-w-0 flex-1">
        <p className="text-xs font-medium text-foreground/85 break-words leading-[1.35]">
          {item.message}
        </p>
        {item.detail && (
          <p className="mt-0.5 text-[11px] text-muted-foreground/55 break-words leading-[1.35]">
            {item.detail}
          </p>
        )}
      </div>
      <button
        onClick={() => dismissToast(item.id)}
        aria-label="Dismiss notification"
        className="shrink-0 rounded-md p-1 text-muted-foreground/40 hover:text-foreground/80 hover:bg-muted/40 transition-colors duration-200"
      >
        <X weight="bold" className="w-3 h-3" />
      </button>
    </div>
  );
}

/**
 * Toast viewport. Rendered once (App root) and driven entirely by the store:
 * surfaces stay transparent — a hairline ring, a blur and a soft shadow keep
 * them readable over whatever the page is showing underneath.
 */
export function Toaster() {
  const toasts = useSyncExternalStore(subscribeToasts, getToasts, getToasts);

  if (toasts.length === 0) return null;

  return (
    <div
      aria-live="polite"
      aria-atomic="false"
      className="pointer-events-none fixed bottom-14 right-4 z-[200] flex w-[min(22rem,calc(100vw-2rem))] flex-col items-end gap-2"
    >
      {toasts.map((item) => (
        <ToastRow key={item.id} item={item} />
      ))}
    </div>
  );
}
