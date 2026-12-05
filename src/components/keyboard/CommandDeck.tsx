import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Fire } from "@phosphor-icons/react";
import { announceCommand, closeDeck, openDeck, pushLayer, useKeyboardState } from "../../lib/keyboard/store";
import { SCOPE_LABELS, type CommandGroup, type CommandSpec } from "../../lib/keyboard/types";

const GROUPS: CommandGroup[] = ["Deck", "Navigate", "Search", "Selection", "File", "View"];

/**
 * The command deck. A blue accent card in the bottom-right corner that lists the
 * commands for *this* page — the contents follow the route, so there is nothing
 * to search or filter: what you see is the whole vocabulary of where you are.
 *
 * It is deliberately not a modal: no scrim, no page dimming, because the point is
 * to keep reading the page while learning its keys.
 */
export function CommandDeck() {
  const { deckOpen, pageCommands, scope } = useKeyboardState();
  const [active, setActive] = useState(0);
  const activeRef = useRef(active);
  activeRef.current = active;
  const panelRef = useRef<HTMLDivElement>(null);

  const rows = useMemo(
    () =>
      pageCommands
        .filter((command) => command.listed !== false)
        .sort(
          (a: CommandSpec, b: CommandSpec) =>
            GROUPS.indexOf(a.group) - GROUPS.indexOf(b.group) ||
            a.title.localeCompare(b.title),
        ),
    [pageCommands],
  );

  const close = useCallback(() => closeDeck(), []);

  // The key listener is attached once per open; it reads rows and the highlight
  // through refs so moving the highlight cannot re-attach (and reset) itself.
  const rowsRef = useRef(rows);
  rowsRef.current = rows;

  const run = useCallback((index: number) => {
    const command = rowsRef.current[index] ?? rowsRef.current[0];
    if (!command) return;
    closeDeck();
    announceCommand(command);
    requestAnimationFrame(() => command.run());
  }, []);

  useEffect(() => {
    if (!deckOpen) return;
    setActive(0);
    const previous = document.activeElement;
    const dispose = pushLayer({ id: "deck", dismiss: close });
    panelRef.current?.focus();

    const onKeyDown = (event: KeyboardEvent) => {
      const list = rowsRef.current;
      if (event.key === "Escape" || event.key === ":") {
        event.preventDefault();
        close();
        return;
      }
      if (event.key === "ArrowDown" || event.key === "j") {
        event.preventDefault();
        setActive((index) => (list.length === 0 ? 0 : (index + 1) % list.length));
        return;
      }
      if (event.key === "ArrowUp" || event.key === "k") {
        event.preventDefault();
        setActive((index) => (index <= 0 ? Math.max(list.length - 1, 0) : index - 1));
        return;
      }
      if (event.key === "Enter") {
        event.preventDefault();
        run(activeRef.current);
        return;
      }
      if (/^[1-9]$/.test(event.key)) {
        event.preventDefault();
        run(Number(event.key) - 1);
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      dispose();
      if (previous instanceof HTMLElement) previous.focus();
    };
  }, [deckOpen, close, run]);

  if (!deckOpen) return null;

  return (
    <div
      ref={panelRef}
      tabIndex={-1}
      role="dialog"
      aria-modal="false"
      aria-label="Keyboard commands"
      className="fixed bottom-4 right-4 z-[96] w-[min(22rem,calc(100vw-2rem))] overflow-hidden rounded-2xl border border-foreground/20 bg-accent-hover/45 text-foreground backdrop-blur-xl shadow-[0_18px_50px_-32px_rgba(0,0,0,0.85)] animate-fade-up focus:outline-none"
    >
      <div className="flex items-center justify-between gap-3 border-b border-foreground/15 px-3.5 py-2">
        <span className="text-[10px] uppercase tracking-[0.14em] text-foreground/60">
          {SCOPE_LABELS[scope]} · {rows.length} {rows.length === 1 ? "command" : "commands"}
        </span>
        <kbd className="rounded-[3px] border border-background/25 bg-background/10 px-1 py-0.5 font-mono text-[9px] leading-none text-background/70">
          esc
        </kbd>
      </div>

      <ul className="py-1" role="listbox" aria-label="Commands">
        {rows.map((command, index) => {
          const isActive = index === active;
          return (
            <li key={command.id} role="option" aria-selected={isActive}>
              <button
                type="button"
                onMouseMove={() => setActive(index)}
                onClick={() => run(index)}
                className={`flex w-full items-center gap-3 px-3.5 py-1.5 text-left transition-colors duration-150 ${
                  isActive ? "bg-foreground/15" : ""
                }`}
              >
                <span className="flex w-11 shrink-0 items-center gap-0.5">
                  {command.keys.map((key, keyIndex) => (
                    <kbd
                      key={`${key}-${keyIndex}`}
                      className={`inline-flex h-4 min-w-[1rem] items-center justify-center rounded-[3px] border px-1 font-mono text-[9px] leading-none ${
                        isActive
                          ? "border-foreground/35 bg-foreground/15 text-foreground"
                          : "border-foreground/25 bg-transparent text-foreground/75"
                      }`}
                    >
                      {key}
                    </kbd>
                  ))}
                </span>
                <span
                  className={`min-w-0 flex-1 truncate text-[11px] ${
                    isActive ? "text-foreground" : "text-foreground/75"
                  }`}
                >
                  {command.title}
                </span>
              </button>
            </li>
          );
        })}
      </ul>

      <div className="flex items-center gap-3 border-t border-foreground/15 px-3.5 py-2 text-[10px] text-foreground/50">
        <span>↑↓ move</span>
        <span>↵ run</span>
        <span>1–9 jump</span>
        <span className="ml-auto">: then ? reopens</span>
      </div>
    </div>
  );
}

/**
 * The floating trigger: a borderless square holding the prompt character and a
 * flame, so the deck always has a visible entrance for people who never press
 * `Esc` then `:`. It also echoes a pending sequence (`g`) while you type one.
 */
export function CommandChip() {
  const { deckOpen, pending, pulse, prompt } = useKeyboardState();
  const [flashing, setFlashing] = useState(false);

  useEffect(() => {
    if (pulse === 0) return;
    setFlashing(true);
    const timer = setTimeout(() => setFlashing(false), 260);
    return () => clearTimeout(timer);
  }, [pulse]);

  if (deckOpen) return null;

  // While a sequence or the `:` prompt is pending the chip shows the key that
  // would complete it, so the grammar is visible without reading the toast.
  const label = pending.length > 0 ? pending.join("") : prompt ? "?" : ":";

  return (
    <>
      {/* Kakoune mode is keyboard-only: the page stops answering the pointer and
          the cursor disappears over it, so a stray click cannot break the mode.
          The chip and the toast sit above this guard and stay clickable. */}
      {prompt && <div aria-hidden className="fixed inset-0 z-[85] cursor-none" />}

      <button
        type="button"
        onClick={openDeck}
        aria-label="Keyboard commands (Esc then colon)"
        title="Esc then : — keyboard commands"
        className={`fixed bottom-3 right-3 z-[90] flex h-8 w-8 flex-col items-center justify-center gap-0.5 rounded-lg bg-transparent font-mono transition-colors duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] hover:bg-accent focus-visible:bg-accent focus-visible:outline-none ${
          flashing || prompt
            ? "text-accent-foreground"
            : pending.length > 0
              ? "text-accent-foreground/80"
              : "text-muted-foreground/35 hover:text-accent-foreground focus-visible:text-accent-foreground"
        }`}
      >
        <span className="text-[10px] leading-none">{label}</span>
        <Fire weight="fill" className="w-3 h-3" />
      </button>
    </>
  );
}
