import { useSyncExternalStore } from "react";

/**
 * The code viewer's reading mode is page state, not component state: the
 * toolbar button, the `e` command and `Esc` are three different owners, and a
 * keystroke cannot reach a `useState` that lives inside the viewer. Same shape
 * as the toast store — a plain module, one snapshot, `useSyncExternalStore`.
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
