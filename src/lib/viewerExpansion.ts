import { useEffect, useSyncExternalStore } from "react";

/**
 * The viewer's reading mode is page state, not component state: the toolbar
 * button, the `e` command and `Esc` are three different owners, and a keystroke
 * cannot reach a `useState` that lives inside the viewer. Same shape as the
 * toast store — a plain module, one snapshot, `useSyncExternalStore`.
 * Both viewers (code and markdown) read the same flag.
 */

let expanded = false;
const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

const getSnapshot = () => expanded;

export function setViewerExpanded(next: boolean) {
  if (next === expanded) return;
  expanded = next;
  for (const listener of listeners) listener();
}

/** The one action both the button and the key are bound to. */
export function toggleViewerExpanded() {
  setViewerExpanded(!expanded);
}

export function useViewerExpanded(): boolean {
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
}

/**
 * The effects that make the mode a *mode*: `Esc` leaves it, the page behind
 * stops scrolling, and leaving the viewer puts it back. Extracted because both
 * cards need exactly this and neither may own the flag while the other is up.
 */
export function useReadingMode(): boolean {
  const expanded = useViewerExpanded();

  useEffect(() => {
    if (!expanded) return;
    // The card is `fixed inset-0` with its own scroll container, so the page
    // underneath must stop scrolling — otherwise the wheel leaks past it.
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    // `Esc` runs on `document`, before the keyboard runtime's window listener,
    // and claims the event: an `Esc` that collapses the viewer must not also
    // reach the chip as "nothing to dismiss".
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.preventDefault();
      setViewerExpanded(false);
    };
    document.addEventListener("keydown", onKeyDown);

    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = previousOverflow;
      // Unmounting must not leave the next file — or the other viewer — already
      // expanded.
      setViewerExpanded(false);
    };
  }, [expanded]);

  return expanded;
}
