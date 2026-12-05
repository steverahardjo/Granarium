# Granarium — UI/UX review (screenshot pass)

> **Historical artifact (2026-12-02 screenshot pass).** Findings below are the input the plan was
> built from; live status lives in `docs/PLAN_UX_FIXES.md`. Since this pass: the home page became a
> dashboard under the shared header (#12), the keyboard guide became the `:`-mode command deck (#20),
> the network graph was fitted to the viewport (since removed entirely), label chips got a
> light-theme style, and the phone
> header was made to scroll. Findings still open: PR conversation rendering, commit metadata card,
> file deep links, diff no-wrap.


**Method:** black-box review only. No source was read; every finding below is from running the
app (`bun run dev` → `http://localhost:3000`) in a browser tab and inspecting what rendered.

- Viewport A: 1280×800, dark theme (default)
- Viewport B: 1280×800, light theme
- Viewport C: 430×900 (phone)
- Auth gate dismissed with **Continue without login** (server token). Repo browsed: `facebook/react`.
- Screenshots: [`docs/ux-review/`](./ux-review/) — numbered in capture order.

Existing known gaps (HANDOVER #7–#11, "Network graph framing") overlap some of this; items
marked **(known)** are confirmation with evidence, the rest are new.

---

## P0 — Broken, fix first

### 1. `/owner/repo/network` renders an empty page **(known)**
[05-network-blank.png](./ux-review/05-network-blank.png)

500 commit nodes and 499 edges *are* mounted, but the React Flow viewport transform is
`matrix(0.55, 0, 0, 0.55, -199173, 266.667)` — i.e. the whole graph is translated ~199k px to the
left of the canvas. What the user sees is an empty surface, the default zoom/fit/lock buttons, and
a black attribution box in the corner.

If this page is meant to ship, the fix is to stop hand-computing the initial translate: run the
dagre layout, take the min node position, and call `fitView()` (or clamp the translate to the graph
bounds) once nodes are measured. Also worth adding: a "fit" affordance that survives a 500-node
graph, and a visible legend/label — right now nothing on the page states what is being shown.

### 2. Phone width (430 px) breaks the app shell
[10-pulls-430px-mobile.png](./ux-review/10-pulls-430px-mobile.png)

- The tab row overflows: **Pull Requests** wraps to two lines and is clipped at the right edge;
  **Issues** and **Network** are pushed completely off-screen with no horizontal scroll and no
  menu affordance — those pages are unreachable on a phone.
- The rate-limit pill, "Open on GitHub", shortcuts and theme toggle are all off-screen.
- The list table keeps 4 columns; the **Comments** header is cut mid-word.
- The repo description collapses to "The library for web and native..." inside a large card.

This is worse than "no mobile navigation" (HANDOVER #8): the desktop shell actively clips. Minimum
viable: a compact header (<sm) with search + a single overflow menu for tabs, and list rows that
drop the Comments/Opened columns below `sm`.

### 3. Light theme: label chips are unreadable
[09-pulls-light-theme.png](./ux-review/09-pulls-light-theme.png)

In dark mode the `CLA Signed` chip is legible; in light mode it becomes near-white text on a
near-white pill (the label background/border tokens are not flipped per theme). Same class of
problem applies to any GitHub label rendered through that chip. Only the swatch colors are exempt
per house style, so this looks like a token gap, not an intentional call.

### 4. Commit header prints an unescaped escape sequence
[07-commit-empty.png](./ux-review/07-commit-empty.png) · [08-commit-diff.png](./ux-review/08-commit-diff.png)

The FILES pane summary literally renders:

```
4 · +225/\u22120
```

That is a string containing `\u2212` (the minus sign) where the value should have been already
interpolated — the DOM text confirmed `+225/\u22120`. It is visible in the primary sidebar of every
commit view.

---

## P1 — Inconsistency and navigation dead ends

### 5. PR and commit pages drop the entire app chrome
[06-pull-request.png](./ux-review/06-pull-request.png) · [07](./ux-review/07-commit-empty.png) · [08](./ux-review/08-commit-diff.png)

Every repo list page has: search box, Code / Pull Requests / Issues / Network tabs, cache badge,
rate-limit pill, "Open on GitHub", shortcuts, theme. The PR and commit detail pages replace all of
that with a thin bar containing a back arrow, the repo name, and the title — plus a standalone
theme toggle. Consequences:

- You cannot jump from a PR to Issues without going back to the repo root.
- The rate-limit pill disappears exactly where diffs fan out the most requests.
- The rule "every repo page renders `RepoTabs`" (CLAUDE.md) is not met by these two routes.

### 6. Files have no URL
[11-file-view.png](./ux-review/11-file-view.png)

Clicking `instructions.md` renders it in the right pane, but the address bar stays at
`/facebook/react`. Direct visits to `/facebook/react/blob/main/package.json` and
`/facebook/react/main/package.json` both rendered the repo README instead. Net effect: no file is
linkable, bookmarkable, or restorable, and browser Back after browsing files leaves the repo
entirely instead of returning to the previous file. The viewer header also shows only the basename
(`instructions.md`) and drops the directory (`.claude/`), so the rendered document loses its
location.

### 7. Commit page starts on a dead end
[07-commit-empty.png](./ux-review/07-commit-empty.png)

Arriving at a commit shows "Select a file from the tree" centered in a pane that is ~80% of the
viewport, with nothing auto-selected — even though the changed-file list is known and small
(4 files here). Auto-select the first changed file, or render a compact "4 files changed" overview
card with per-file +/- and let the user pick.

### 8. Commit page shows no commit metadata
[07](./ux-review/07-commit-empty.png) · [08](./ux-review/08-commit-diff.png)

There is a title and a short SHA. Missing: author, committer, authored/committed dates, full message
body, parent commits, "browse repo at this commit", associated PR, and CI status. On GitHub the
commit page is the place you check *who* and *when*; here that information exists nowhere.

### 9. Commit page tree is a truncated glyph soup
[08-commit-diff.png](./ux-review/08-commit-diff.png)

With a deep change set the tree collapses paths into `pack… / react-native-… / …` — three ellipses,
no tooltip, and no search field (the code browser's tree has one). Adding `title` attributes with the
full path plus the same search box would resolve it cheaply.

### 10. PR page never shows the conversation
[06-pull-request.png](./ux-review/06-pull-request.png)

The summary card advertises "1 comments", but the page goes straight to *Files changed*. There is no
description body rendering, no comment thread, and no inline review comments attached to diff lines.
For a read-only browser, reading a discussion is the main reason to open a PR, so this is a
capability gap rather than polish. (Grammar nit in the same card: **"1 commits"**.)

### 11. Split diff breaks on long lines
[06](./ux-review/06-pull-request.png) · [08](./ux-review/08-commit-diff.png)

At 1280 px the side-by-side view soft-wraps long lines, so a single logical line becomes 2–3 rows and
the two columns drift out of alignment; the right column is also clipped at the viewport edge. The
`a/… → b/…` file header truncates both sides to the same string
(`…ests__/ReactDOMServerPartialHydrationActivity-test.internal.js`), so added/renamed distinction is
invisible. Prefer no-wrap + horizontal scroll inside the diff pane (the pane already has
`overflow-x-auto`), and middle-truncate the header path instead of tail-truncating both.

---

## P2 — Polish, ordered by payoff

| # | Finding | Evidence |
|---|---|---|
| 12 | **Landing page is nearly empty.** No header, no rate-limit status, no recent/open repos, no keyboard hint. "QUICK OPEN" is a collapsed disclosure with no indication of content. The grey `facebook/react` looks like a filled value more than a placeholder. Once the gate is dismissed there is no visible way back to "Login with GitHub". | [01-home.png](./ux-review/01-home.png) |
| 13 | **Repo identity mismatch.** Search field keeps the typed `facebook/react` while the header renders `react / react` (API `full_name` after GitHub's transfer). The field is 44 chars wide, borderless, and reads as static text rather than an input. | [02-repo-code.png](./ux-review/02-repo-code.png) |
| 14 | **Issue/PR lists have no filtering.** Open/Closed/All only. No label filter, author filter, sort control, or result counts on the tabs — while the issue rows already render label chips, so the data is in hand. | [04-issues.png](./ux-review/04-issues.png) |
| 15 | **PR rows carry less info than GitHub.** No draft state, review decision, mergeability, or `+/-` diffstat. The label slot is empty on every PR row, leaving rows visually sparse next to the issues list. | [03-pulls.png](./ux-review/03-pulls.png) |
| 16 | **Skeletons don't match final rows.** Four one-line bars; real rows are title + metadata line + avatar. No text equivalent for assistive tech, no row count. | [03-pulls.png](./ux-review/03-pulls.png) |
| 17 | **Nested scroll model is invisible.** PR/commit pages use a fixed-height inner scroller (measured: 2172 px content in a 457 px pane, document itself does not scroll), so the wheel over the page does nothing and no scrollbar is visible — a long diff reads as a stuck page. | [06](./ux-review/06-pull-request.png) |
| 18 | **Empty states are bare.** A dash glyph and one line of muted text, no CTA, no "back to repo". | [07-commit-empty.png](./ux-review/07-commit-empty.png) |
| 19 | **Devtools bubble overlaps content.** The TanStack devtools orb sits bottom-right during development and covers the Comments column. Dev-only, but consider a less intrusive default. | all dark screenshots |
| 20 | **Shortcut discoverability.** Shortcuts exist behind an icon-only button in the header; no first-run hint (`?`), no mention on the landing page. | [02](./ux-review/02-repo-code.png) |

---

## What already works (keep it)

- **Cache honesty:** `cached · 7m ago` + `Refresh` on the repo card, and the cache badge is present on
  every list page — the promise in `docs/caching_work.md` is visible in the UI.
- **Rate-limit pill** with `4,889 / 5,000` and an accessibility label including the reset window.
- **Issues list** renders GitHub labels as real chips with color, plus comment counts.
- **Diff viewer** quality: split/unified toggle, per-file `+N` chips, collapsed
  `36 unmodified lines` / `173 unmodified lines` blocks, GitHub Dark theme selector, expand control.
- **File tree** (code browser) with search, git lanes, `+N` change chips, and a working
  hide-sidebar rail.
- Typography pairing (Inter + JetBrains Mono) and the dark surface hierarchy read consistently.

---

## Suggested order

1. Commit FILES `\u2212` string (P0.4) — one-line fix, currently visible on every commit.
2. Light-theme label chips (P0.3) — token fix.
3. Mobile header + responsive list columns (P0.2) — largest reachability win.
4. Network `fitView` (P0.1).
5. File URLs + auto-select on commit (P1.6, P1.7).
6. Restore `RepoTabs`/rate-limit on PR + commit pages (P1.5).
7. PR conversation + inline review comments (P1.10) — biggest capability gap after the above.
8. List filters, PR row metadata, landing page content (P2).

---

## How this was captured

```bash
bun run dev                     # http://localhost:3000 (left running for follow-up passes)
# browser tab: /, /facebook/react, /pulls, /issues, /network,
#              /pull/38505, /commit/7d30110…, file view, light theme, 430×900
```

No code was modified for this review; only this file and `docs/ux-review/*.png` were added.
