# Granarium — plan: keyboard-first interaction and the command deck

**Decision record (operator, these passes):**

- `Esc` leaves insert mode; `:` enters **kakoune mode** — it does not open anything by
  itself. Entering the mode raises a **pinned toast** (`? keyboard guide · q quit`) that
  stays until the mode ends.
- In the mode, `?` opens the **keyboard guide / command deck**, `q` (or `Esc`, or `:`)
  leaves the mode.
- The mode is **keyboard-only**: the page stops answering the pointer and the cursor
  vanishes over it, so no click or text selection can break the mode. The chip and the
  toast sit above that guard and stay usable.
- The deck **teaches and runs** (arrows or `j/k`, `Enter` executes, `1`–`9` jump), wears
  **the app's accent blue at ~45% with a blur**, and has **no search field and no scrim**:
  its contents follow the route, and the page has to stay readable.
- The trigger is a **borderless square** in the bottom-right corner holding `:` above a flame.

This pass ships **the plan plus phase 0**.

**Why it matters.** Today the app is pointer-first with a keyboard fig leaf. `SHORTCUTS` in
`lib/hooks/useKeyboardGuide.ts` advertises `Ctrl+K`, `Ctrl+Shift+T`, `j/k` list navigation,
`t`/`c` zone focus and more — grep finds handlers for **none** of them. The one binding that
does exist (`Esc` opens the shortcut drawer) fights the drawers and modals that also own
`Esc`. So the drawer currently teaches commands that will not run. A keyboard-first product
cannot ship a cheat sheet that lies.

---

## 1. The model

### 1.1 Two modes, one rule

| Mode | Entered by | Keys go to |
|---|---|---|
| **Normal** (default) | `Esc`, page load, after any command | the command dispatcher: single keys and `g`-sequences |
| **Kakoune** (`:` prompt) | `:` in Normal | the prompt's single-key commands (`?` guide), `q`/`Esc`/`:` to leave |
| **Insert** | focusing any `input`, `textarea`, `select`, `[contenteditable]` | the focused field, untouched |

`Esc` always returns to Normal. Kakoune mode is the only state that also takes the pointer
away, because a mode you can accidentally click out of is not a mode. That is the whole mode system — no modal status bar, no
colon prompt, no operator grammar. It is kakoune's `Esc` and vim's, nothing more.

The consequence that makes hotkey-only work: **in Normal mode no keystroke is ever lost to
a stray focus.** Today `Tab` is the only way to reach most controls, and `j`/`k` do nothing
outside a field because nothing is listening.

### 1.2 Key grammar

- `x` — one key, normal mode.
- `g x` — two-key sequence, 900 ms window, prefix shown live on the chip while pending
  (chip label flips from `:` to `g` until the sequence resolves or times out).
- `:` — the deck. The only "prompt" character in the grammar.
- Modifiers are reserved: we claim no `Ctrl`/`Cmd`/`Alt` chord, so browser and OS
  shortcuts keep working. This retires the fake `Ctrl+K` promise (`Ctrl+K` is the address
  bar in Chrome and Firefox anyway).
- `Esc` is not a command; it is the dismiss edge (layers stack, see §4.3).

### 1.3 Key map

Live in phase 0 is marked ✅; the rest is what later phases bind. Nothing enters the deck
until its handler exists — the deck renders the registry, so what you read is what runs.

| Scope | Keys | Command | Phase |
|---|---|---|---|
| any | `:` | Enter kakoune mode (pinned toast) | ✅ 0 |
| kakoune | `?` | Open the command deck | ✅ 0 |
| kakoune | `q` / `Esc` / `:` | Leave kakoune mode | ✅ 0 |
| any | `Esc` | Dismiss the top layer, else leave Insert | ✅ 0 |
| any | `/` | Focus the page's search field | ✅ 0 |
| repo pages | `g h` | Go home | ✅ 0 |
| repo pages | `g c` / `g p` / `g i` | Code / Pulls / Issues | ✅ 0 |
| repo code | `g b` | Branch & tag picker | 1 |
| repo code | `t` / `c` | Focus file tree / code viewer | 3 |
| repo code | `e` | Expand / collapse the file viewer (reading mode, code + markdown) | ✅ 2 |
| lists (issues, pulls, commits) | `j` / `k` / `↓` / `↑` | Move through rows | 2 |
| lists | `Enter` / `o` | Open the row | 2 |
| lists | `y` | Copy the row's URL | 2 |
| lists | `s` / `o` (issues) | Cycle state tabs (open/closed/all) | 2 |
| issues + pulls | `[` / `]` | Previous / next item of the same list | 2 |
| code viewer | `j` `k` `d` `u` `gg` `G` | Scroll by line / half page / to edge | 3 |
| code viewer | `o` | Open the current file in the editor | 3 |
| repo code | `Esc` | Leave reading mode before anything else | ✅ 2 |
| any | `?` | Unbound on purpose — `:` is the prompt char, `?` stays free for future search | — |

### 1.3.1 The echo

Kakoune mode owns the key it takes, so a command that runs leaves no trace on the page and
a key that is unbound looks like a broken keyboard. Every command the prompt (or the deck,
which is reached through the same mode) runs therefore raises a short toast: the command's
title over the keys that played it (`Expand the code viewer` / `e`), 1.8 s. A miss answers
plainly — `No command · x is not bound here`. Normal mode stays silent: there the page
itself is the feedback.

### 1.4 What "only hotkey" has to mean

1. **Reachable:** every interactive element is either a command or reachable by `Tab` in a
   sane order (footer/docs link, header icons).
2. **Visible state:** the keyboard cursor is a real focus ring, never a colour-only hover.
   Active zone containers get `ring-2 ring-accent-foreground/25` only while the session is
   in keyboard mode (first keypress), so mouse users see no extra chrome.
3. **Discoverable:** the deck lists the current page's commands, and the chip is always
   there to say a deck exists.
4. **Reversible:** `Esc` never navigates — it dismisses. Navigation is `g`-sequences or a
   command picked in the deck.

---

## 2. The surface: chip + deck

### 2.1 Chip (the trigger, bottom-right)

```
                                        ┌───────────────────────────────┐
                                        │  ISSUES · 7 COMMANDS      esc │
   page stays fully visible             │  :   Open the command deck    │
   (no scrim, no dimming)               │  g c Code                     │
                                        │  g p Pull requests            │
                                        │  ↑↓ move  ↵ run  1–9 jump     │
                                        └───────────────────────────────┘
                                 ┌──┐
                                 │: │  ← trigger: 32×32, no border,
                                 │🔥│     `:` over a flame
                                 └──┘
```

- Fixed `bottom-3 right-3`, 32 × 32, **no border, no ring, no card**: a bare square holding
  the `:` glyph above a flame (`Fire` from Phosphor, `weight="fill"`).
- `text-muted-foreground/35`, `hover:bg-accent` + `text-accent-foreground`,
  `focus-visible:bg-accent` — quiet until touched, then the accent blue.
- Always mounted (except while the deck is open); `aria-label="Keyboard commands (Esc then
  colon)"`, `title="Esc then : — keyboard commands"`, a real `<button>` so `Tab` reaches it.
- Echoes state: `:` normally, `g` while a sequence is pending, `?` while kakoune mode is
  on (the key that would open the guide). An `Esc` with nothing to dismiss pulses it once
  (260 ms) as acknowledgement.
- Toasts move to `bottom-14` so the chip and the toast stack never overlap.
- The echo (§1.3.1) lands in that `bottom-14` stack, so running a command from kakoune
  mode never covers the chip that says the mode is on.
- Known dev-only collision: the devtools bubble sits in the same corner (P2.19). It is not
  in a production build; if it stays annoying, move the bubble, not the chip.
- While kakoune mode is on, an invisible `fixed inset-0` guard (`z-[85]`, `cursor-none`)
  swallows pointer events over the page: no clicks, no selection, no cursor. The chip
  (`z-[90]`), the deck (`z-[96]`) and toasts (`z-[200]`) stay above it, so the mouse can
  still open the guide or dismiss the toast — the *page* is what stops listening.

### 2.2 Deck (the blue card, not a modal)

It is **not** a modal: no scrim, no backdrop over the page, no page scroll lock. The whole
point is that you keep looking at the page while you learn what it answers to.

- Panel: `fixed bottom-4 right-4 z-[96] w-[min(22rem,calc(100vw-2rem))] rounded-2xl`,
  `bg-accent-hover/45 backdrop-blur-xl`, `border border-foreground/20` — the accent blue the
  active tab already uses (`--accent-hover`: `#828fff` dark, `#5b5bd6` light), translucent
  enough that the page ghosts through, with `text-foreground` on top so it stays legible in
  both themes instead of trading contrast for the tint.
- Header: the **scope label and command count** (`Issues · 7 commands`) plus an `esc` chip.
  The label is the whole information model: the deck's contents are derived from where you
  are, so there is nothing to search for and therefore **no filter field** — the list is the
  complete vocabulary of that page.
- Body: one row per command, `kbd` badges left, label right, ordered by group
  (`Deck`, `Navigate`, `Search`, `Selection`, `File`, `View`). The active row is
  `bg-background/15` with a full-strength label; others sit at `/75`.
- Footer: `↑↓ move · ↵ run · 1–9 jump`, with `: then ? reopens` pushed right.
- The `:` row itself is registered with `listed: false`: you are already inside the deck,
  so offering "enter kakoune mode" as a row would be backwards.
- Keys while open: `↑↓` or `j/k` move, `Enter` runs (the highlighted row, else the first),
  `1`–`9` run that row, `Esc` or `:` closes, click runs. Focus moves to the panel
  (`tabIndex={-1}`) and returns to where it came from on close.
- Because there is no input, nothing here competes with insert mode — the panel is a focus
  target, not a field.

### 2.3 Why one surface, not two

`ShortcutOverlay` is deleted. A drawer that only teaches and a palette that only runs is two
things to learn and two lists to keep honest. The deck is both: read it, or run from it.

### 2.4 Reading mode (code and markdown)

The file card can fill the viewport: `e`, or the expand button in its toolbar, or `Esc` to
come back. Three owners, so the flag lives in `lib/viewerExpansion.ts` beside the toast
store rather than in the viewer's `useState` — a keystroke cannot reach component state.

- The card is portalled to `document.body`: the page wrapper animates with a transform,
  which would otherwise contain `position: fixed`.
- `document.body` gets `overflow: hidden` for as long as it is up; the card has the only
  scroll container.
- `Esc` is claimed on `document` and calls `preventDefault()`, so the collapse does not
  also reach the runtime and pulse the chip as "nothing to dismiss".
- Both viewers share the flag and the `useReadingMode()` hook (Esc, body lock, reset);
  only their card markup differs. The toggle itself is one `ExpandToggle` component, so
  the two headers cannot drift.
- The key is registered **only while a code or markdown file is open** — images, tables,
  audio and binaries have no card to expand, and the deck may not advertise what does
  nothing.
- Leaving the page or the viewer resets the flag, so the next file does not open expanded.

---

## 3. Architecture

```
src/lib/keyboard/
  types.ts        CommandScope, CommandSpec
  dispatcher.ts   isTypingTarget(), sequence matching (pure, unit-testable)
  useKeyboard.tsx KeyboardProvider + useCommands() + useDeck()
src/components/keyboard/
  CommandChip.tsx
  CommandDeck.tsx
```

```ts
export type CommandScope =
  | "global" | "home" | "repo" | "pulls" | "issues" | "issue"
  | "pull" | "commit";

export interface CommandSpec {
  id: string;                 // "nav.pulls"
  group: "Deck" | "Navigate" | "Search" | "Selection" | "File" | "View";
  title: string;              // "Pull requests"
  keys: string[];             // [":"] | ["g", "p"] — display and binding are the same array
  scopes: CommandScope[];     // where it exists
  run: () => void;
  /** false for the deck's own chrome (Esc); hidden rows are still bound. */
  listed?: boolean;
}
```

- **One registry, two consumers.** The provider holds the flat command list; the dispatcher
  binds it and the deck renders it. A command cannot exist in the deck without being
  dispatchable, and cannot be dispatchable without appearing there.
- **Registration.** `App` builds global + navigation commands from the route; pages in
  phases 2–3 call `useCommands([...])` for their own (roving rows, viewer scroll). The
  provider keys registrations by a stable id list so re-renders do not thrash.
- **Dispatch.** A single `keydown` listener in capture phase. Order: (1) a layer is open →
  let that layer handle its keys; (2) `Esc` → dismiss edge; (3) typing target → bail;
  (4) modifier held → bail; (5) append to the sequence buffer, resolve or time out (900 ms).
- **Layer stack.** `pushLayer({ id, dismiss })` wraps the deck, `Overlay` modals, the PR
  comments panel and the file-viewer expand. Only the top layer sees `Esc`, and focus
  returns to the element that opened it. This fixes today's bug where `Esc` with the drawer
  open runs two handlers, and stops `Esc` reaching a page handler while a modal is up.
- **Dev assertion.** In `import.meta.env.DEV`, warn on duplicate `(scope, keys)` pairs so a
  key clash cannot ship silently.

### 3.1 Scope resolution

`route → scope`: `null` → `home`; `pullList` → `pulls`; `issueList` → `issues`;
`issueNumber` → `issue`; `pullNumber` → `pull`; `commitSha` → `commit`; else `repo`.
This replaces `ShortcutContext` and is derived from the same `ParsedRoute` the App
already switches on.

---

## 4. Phases

### Phase 0 — registry, chip, deck, honest keys (this pass)

1. `lib/keyboard/*` + `components/keyboard/*`.
2. Delete `useKeyboardGuide.ts`, `useEscapeGuide.ts`, `ShortcutOverlay.tsx`; rewire `App`
   (`onOpenGuide` → opens the deck, retitled "Keyboard commands (:)").
3. Bind only the ✅ rows in §1.3 — six commands, all genuinely working.
4. Toaster lifted to `bottom-14`.

**Acceptance:** `Esc` with nothing open does not navigate; `:` raises the pinned toast and
locks the pointer without opening anything; `: ?` opens the deck on `/`, `/owner/repo`,
`/owner/repo/issues`; every listed row runs and navigates; `q` (and `Esc`, and
`:`) leaves the mode and dismisses the toast; `Tab` reaches the chip and `Enter` opens the
deck; no console warning about duplicate keys. `tsc` + `lint` silent. Screenshots: deck open, dark + light, 1500 and
430 px.

### Phase 1 — sequences and depth (small)

`g b` branch picker; `y` copies the current URL; `gg`/`G` page scroll on list pages;
`[`/`]` prev/next item across issues and pulls. Move `PullListPage`'s ad-hoc `Esc` listener
and `Overlay`'s onto the layer stack.

### Phase 2 — roving lists (the real work)

`useRovingList` + `RovingList`: issues, pulls, commits and the home shortcut list become
`role="listbox"` with `aria-activedescendant`, `j/k/↑↓` move, `Enter/o` opens, `y` copies,
`s` cycles state tabs, `[`/`]` step items. The loaded-page infinite scroll keeps working:
`k` at the first row loads the previous page, `j` at the last loads the next.

### Phase 3 — code page zones

Zone model `header | rail (tree) | main (viewer) | footer`: `Tab` cycles zones, `t`/`c` jump
to tree/viewer, tree keeps `h/j/k/l/Enter` with the focus ring on the tree container, viewer
gets `j/k/d/u/gg/G`, `o` opens the editor menu, `/` focuses tree search.

### Phase 4 — polish

Recently-used commands first (localStorage), `?` free for a real search, zone-ring fade
after 3 s idle, `:` prefix inside a text field (`Esc` first) left alone on purpose.

---

## 5. Risks

- **`:` on non-US layouts.** On some layouts the colon needs `Shift+;`. Bind both `:` and
  `Shift+;` and show `:` in the deck. (Same reason the old `?` idea was dropped.)
- **Single-key commands in Normal mode vs. browser find-as-you-type:** Firefox's
  "type to find" is opt-in; Chrome has none. Acceptable.
- **A mode that eats the pointer** is a blunt instrument: a user who enters it by accident
  sees the cursor vanish. It is recoverable in one key (`q`, advertised in the pinned toast
  and on the chip), and nothing is destroyed by it — worth the bluntness to keep the mode
  honest.
- **`j`/`k` while a list has no selection:** the first `j` selects the first row rather than
  jumping, so the keyboard cursor is never invisible.
- **Deck translucency over busy pages** (code viewer screenshots): `bg-card/55` may need
  lifting to `/65` on the code route; verify visually before shipping phase 0.
- **Focus return.** If the deck is opened from the chip, focus must return to the chip;
  if opened by `:`, to the previously focused element (usually `body`).
