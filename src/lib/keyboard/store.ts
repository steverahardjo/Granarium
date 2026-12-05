import { useEffect, useRef, useSyncExternalStore } from "react";
import { isTypingTarget, resolveSequence } from "./dispatcher";
import { toast } from "../toast";
import type { CommandScope, CommandSpec, Layer } from "./types";

/**
 * The keyboard state lives in a module store rather than a context so any page
 * can register commands without being wrapped, and the deck, the dispatcher and
 * the chip always read one snapshot.
 */

interface KeyboardState {
  /** Every registered command, all scopes. */
  commands: CommandSpec[];
  /** The commands available on this page (scope match). */
  pageCommands: CommandSpec[];
  scope: CommandScope;
  deckOpen: boolean;
  /** Increments when `Esc` has nothing to dismiss, so the chip can flash. */
  pulse: number;
  /** Pending sequence prefix, e.g. `["g"]`, echoed on the chip. */
  pending: string[];
  /** `:` mode: the next key is one of the prompt commands (`?` for the deck). */
  prompt: boolean;
}

const SEQUENCE_TIMEOUT_MS = 900;

/** Owners hold a getter, so command handlers are never stale. */
const owners = new Map<symbol, () => CommandSpec[]>();
const layers: Layer[] = [];

let scope: CommandScope = "global";
let deckOpen = false;
let pulse = 0;
let pending: string[] = [];
let prompt = false;
let promptToast: number | null = null;
let sequenceTimer: ReturnType<typeof setTimeout> | null = null;

const listeners = new Set<() => void>();

const collect = () => [...owners.values()].flatMap((get) => get());
const inScope = (command: CommandSpec) =>
  command.scopes.includes("global") ||
  command.scopes.includes(scope) ||
  (prompt && command.scopes.includes("prompt"));

let snapshot: KeyboardState = {
  commands: [],
  pageCommands: [],
  scope,
  deckOpen,
  pulse,
  pending,
  prompt,
};

function emit() {
  const commands = collect();
  snapshot = {
    commands,
    pageCommands: commands.filter(inScope),
    scope,
    deckOpen,
    pulse,
    pending,
    prompt,
  };
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

const getSnapshot = () => snapshot;

function warnOnClashes(commands: CommandSpec[]) {
  // Dev-only duplicate-binding warning. `process.env.NODE_ENV` is what the
  // bundler inlines — `import.meta.env` is Vite's convention and stays
  // undefined in a browser bundle, which made `bun run start` white-screen.
  if (process.env.NODE_ENV === "production") return;
  const seen = new Map<string, string>();
  for (const command of commands) {
    for (const commandScope of command.scopes) {
      const key = `${commandScope}:${command.keys.join(" ")}`;
      const previous = seen.get(key);
      if (previous && previous !== command.id) {
        console.warn(`[keyboard] "${key}" is bound twice: ${previous} and ${command.id}`);
      }
      seen.set(key, command.id);
    }
  }
}

/** Re-reads every registration. `/` free on this page should never need it. */
export function refreshCommands() {
  emit();
}

export function setScope(next: CommandScope) {
  if (next === scope) return;
  scope = next;
  prompt = false;
  clearPending();
  emit();
}

/**
 * `:` alone does not open the deck — it announces the mode. The deck is `:` then
 * `?`, so a stray colon cannot throw a panel over the page you are reading.
 */
export function enterPrompt() {
  if (prompt) {
    exitPrompt();
    return;
  }
  clearPending();
  prompt = true;
  emit();
  // Pinned, not timed: the mode stays on until you leave it, so the hint that
  // says how to leave it must stay too.
  promptToast = toast.info("Kakoune mode on", {
    detail: "? keyboard guide · q quit",
    durationMs: 0,
  });
}

export function exitPrompt() {
  if (!prompt) return;
  prompt = false;
  if (promptToast !== null) {
    toast.dismiss(promptToast);
    promptToast = null;
  }
  emit();
}

/**
 * Plays back what just ran. Kakoune mode swallows the keystroke it took, so the
 * only proof anything happened is this echo: the command's name over the keys
 * that produced it. The deck uses it too, for the same reason.
 */
export function announceCommand(command: CommandSpec) {
  toast.info(command.title, {
    detail: command.keys.join(" "),
    durationMs: 1800,
  });
}

export function openDeck() {
  if (deckOpen) return;
  clearPending();
  prompt = false;
  // The deck is the prompt's destination; the mode hint has done its job.
  if (promptToast !== null) {
    toast.dismiss(promptToast);
    promptToast = null;
  }
  deckOpen = true;
  emit();
}

export function closeDeck() {
  if (!deckOpen) return;
  deckOpen = false;
  emit();
}

export function bumpPulse() {
  pulse += 1;
  emit();
}

/** Layers claim `Esc`: only the top one is dismissed. */
export function pushLayer(layer: Layer): () => void {
  layers.push(layer);
  return () => {
    const index = layers.findIndex((entry) => entry.id === layer.id);
    if (index >= 0) layers.splice(index, 1);
  };
}

export function layerCount() {
  return layers.length;
}

function clearPending() {
  if (sequenceTimer !== null) {
    clearTimeout(sequenceTimer);
    sequenceTimer = null;
  }
  if (pending.length > 0) {
    pending = [];
    emit();
  }
}

function setPending(keys: string[]) {
  if (sequenceTimer !== null) clearTimeout(sequenceTimer);
  pending = keys;
  sequenceTimer = setTimeout(() => {
    sequenceTimer = null;
    pending = [];
    emit();
  }, SEQUENCE_TIMEOUT_MS);
  emit();
}

function handleKeyDown(event: KeyboardEvent) {
  if (event.defaultPrevented) return;

  // A layer (deck, modal, panel) owns every key while it is up.
  if (layers.length > 0) return;

  const active = document.activeElement;

  if (isTypingTarget(active)) {
    // Insert mode: the field keeps its keys, except the one that leaves it.
    if (event.key === "Escape") {
      event.preventDefault();
      (active as HTMLElement).blur();
    }
    return;
  }

  if (prompt) {
    if (event.key === "Escape" || event.key === ":" || event.key === "q") {
      event.preventDefault();
      exitPrompt();
      return;
    }
    if (event.ctrlKey || event.metaKey || event.altKey || event.key.length !== 1) return;

    const command = snapshot.pageCommands.find(
      (candidate) => candidate.keys.length === 1 && candidate.keys[0] === event.key,
    );
    event.preventDefault();
    exitPrompt();
    if (command) {
      announceCommand(command);
      command.run();
    } else {
      // A miss is worth saying out loud: the mode has already taken the key, so
      // silence would read as a broken keyboard rather than an unbound one.
      toast.info("No command", {
        detail: `${event.key} is not bound here`,
        durationMs: 1600,
      });
    }
    return;
  }

  if (event.key === "Escape") {
    event.preventDefault();
    clearPending();
    bumpPulse();
    return;
  }

  if (event.ctrlKey || event.metaKey || event.altKey) return;
  // Single characters only: arrows, F-keys and dead keys belong to pages.
  if (event.key.length !== 1) return;

  const buffer = [...pending, event.key];
  const { exact, prefix } = resolveSequence(snapshot.pageCommands, buffer);

  if (exact && !prefix) {
    event.preventDefault();
    clearPending();
    exact.run();
    return;
  }

  if (prefix) {
    event.preventDefault();
    setPending(buffer);
    return;
  }

  clearPending();
}

/**
 * Mounted once by `App`: keeps the scope in step with the route and owns the
 * single `keydown` listener.
 */
export function useKeyboardRuntime(pageScope: CommandScope) {
  useEffect(() => {
    setScope(pageScope);
  }, [pageScope]);

  useEffect(() => {
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);
}

export function useKeyboardState(): KeyboardState {
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
}

/**
 * Registers commands for as long as the caller stays mounted. Re-registration
 * happens only when the ids or the keys change; handlers are read live.
 */
export function useCommands(build: () => CommandSpec[]) {
  const buildRef = useRef(build);
  buildRef.current = build;

  const signature = build()
    .map((spec) => `${spec.id}:${spec.keys.join("")}`)
    .join("|");

  useEffect(() => {
    const owner = Symbol("commands");
    owners.set(owner, () => buildRef.current());
    warnOnClashes(collect());
    emit();
    return () => {
      owners.delete(owner);
      emit();
    };
  }, [signature]);
}
