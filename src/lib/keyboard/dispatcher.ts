import type { CommandSpec } from "./types";

/**
 * Insert mode: a focused field owns its keystrokes. `Esc` is the one key the
 * dispatcher still consumes there, to leave insert mode.
 */
export function isTypingTarget(target: Element | null): boolean {
  if (!target) return false;
  if (target instanceof HTMLInputElement) {
    // A checkbox or a button-ish input has no caret to protect.
    return !["checkbox", "radio", "button", "submit", "reset", "range", "color"].includes(
      target.type,
    );
  }
  if (target instanceof HTMLTextAreaElement || target instanceof HTMLSelectElement) return true;
  if (target instanceof HTMLElement && target.isContentEditable) return true;
  return false;
}

/** Keys that a sequence buffer can be compared against, ignoring display order. */
export function sameKeys(a: string[], b: string[]): boolean {
  return a.length === b.length && a.every((key, i) => key === b[i]);
}

export function isPrefix(prefix: string[], full: string[]): boolean {
  return prefix.length < full.length && prefix.every((key, i) => key === full[i]);
}

/**
 * `exact` is a complete match for the buffer, `prefix` says a longer sequence
 * also starts with it, so the dispatcher should keep waiting for the next key.
 */
export function resolveSequence(
  commands: CommandSpec[],
  buffer: string[],
): { exact: CommandSpec | null; prefix: boolean } {
  const exact = commands.find((command) => sameKeys(command.keys, buffer)) ?? null;
  const prefix = commands.some((command) => isPrefix(buffer, command.keys));
  return { exact, prefix };
}
