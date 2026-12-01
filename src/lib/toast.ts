/**
 * Small toast store.
 *
 * Deliberately framework-free: the store is a plain module so any code path
 * (hooks, event handlers, modules without React) can raise a toast. The
 * `<Toaster />` component subscribes with `useSyncExternalStore`.
 */

export type ToastTone = "info" | "success" | "error";

export interface ToastItem {
  id: number;
  message: string;
  detail?: string;
  tone: ToastTone;
  /** Auto-dismiss delay in ms; `0` keeps the toast until dismissed. */
  durationMs: number;
}

export interface ToastOptions {
  tone?: ToastTone;
  detail?: string;
  durationMs?: number;
}

const DEFAULT_DURATION = 2600;
const MAX_VISIBLE = 4;

let toasts: ToastItem[] = [];
let nextId = 1;
const listeners = new Set<() => void>();

function commit(next: ToastItem[]) {
  toasts = next;
  for (const listener of listeners) listener();
}

export function subscribeToasts(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Stable snapshot for `useSyncExternalStore`. */
export function getToasts(): ToastItem[] {
  return toasts;
}

export function dismissToast(id: number) {
  if (!toasts.some((t) => t.id === id)) return;
  commit(toasts.filter((t) => t.id !== id));
}

export function dismissAllToasts() {
  if (toasts.length === 0) return;
  commit([]);
}

/** Raises a toast and returns its id. */
export function showToast(message: string, options: ToastOptions = {}): number {
  const id = nextId++;
  const item: ToastItem = {
    id,
    message,
    tone: options.tone ?? "info",
    durationMs: options.durationMs ?? DEFAULT_DURATION,
    ...(options.detail !== undefined ? { detail: options.detail } : {}),
  };

  // Newest first, but never more than MAX_VISIBLE on screen — the oldest
  // visible toast is retired so a burst of failures cannot bury the UI.
  commit([item, ...toasts].slice(0, MAX_VISIBLE));
  return id;
}

/**
 * Convenience surface for call sites that do not care about ids:
 * `toast.success("Copied")`, `toast.error("Fetch failed", { detail })`.
 */
export const toast = {
  info: (message: string, options?: Omit<ToastOptions, "tone">) =>
    showToast(message, { ...options, tone: "info" }),
  success: (message: string, options?: Omit<ToastOptions, "tone">) =>
    showToast(message, { ...options, tone: "success" }),
  error: (message: string, options?: Omit<ToastOptions, "tone">) =>
    showToast(message, { ...options, tone: "error", durationMs: options?.durationMs ?? 4000 }),
  dismiss: dismissToast,
  dismissAll: dismissAllToasts,
};
