# Granarium — plan: UX fixes + cached-repo shortcuts

**Inputs:** `docs/UX_REVIEW.md` (screenshot pass, 2026-12-02) + the standing docs —
`CLAUDE.md` (UI conventions, verification protocol, data rules), `docs/HANDOVER.md`
(status table), `docs/error_handling.md`, `docs/caching_work.md`, `README.md` (route table).

**Scope of this plan**

1. Fix everything the review graded **P0**.
2. Fix the cheap **P1** items that live in the same files (commit auto-select, commit
   metadata, tree labels).
3. **New feature instead of P2.12:** a **Repos tab** — a keyboard-friendly shortcut list of
   every repository this browser has already opened, read straight out of the
   `granarium-cache` IndexedDB store. It replaces the "empty landing page" polish item.
4. Defer the rest of the P2 polish (documented in Phase 4) so this branch stays reviewable.

Every phase ends with the CLAUDE.md gate: `bunx tsc --noEmit`, `bun run lint`, screenshots at
1280 dark / 1280 light / 430 px, and an operator confirmation request.

### Status (updated after the first pass)

| Item | State |
|---|---|
| 1.1 minus sign in the commit summary | ✅ shipped |
| 1.2 label chips in light theme | ✅ shipped (`lib/labelStyle.ts`) |
| 1.3 network graph off-screen | ✅ shipped (fit + clamp + anchor) |
| 1.4 phone-width header/tabs/tables | ✅ shipped |
| 2.x file URLs, commit metadata, PR chrome | ⬜ deferred |
| 3 Repos tab from IndexedDB | ✅ shipped |
| 3.5 Home dashboard (greeting, stats, messages) | ✅ shipped — see "Phase 3.5" below |
| 4 remaining polish | ⬜ deferred |

---

## Phase 1 — P0 correctness (one commit each)

| # | Item | Files | Notes |
|---|---|---|---|
| 1.1 | Commit sidebar prints `+225/\u22120` | `src/pages/CommitPage.tsx` | Literal `/\u2212` sits inside JSX text. Replace with `{"\u2212"}` and keep the spaces tight: `4 · +225 −2`. |
| 1.2 | Light-theme label chips are invisible | `src/pages/IssueListPage.tsx`, `src/pages/PullListPage.tsx`, new `src/lib/labelStyle.ts` | GitHub hex colors assume a white page. Derive text color from the label color's luminance and force a readable tint/background in light theme (`darken(color, 45%)` text + `color * 0.12` background); keep dark theme as-is. |
| 1.3 | `/network` renders off-screen | `src/pages/NetworkGraphPage.tsx` | Stop hand-computing `x: -(maxX - innerWidth/3)`. After layout, compute the graph bbox and fit it: `zoom = min(1, min(vw/(w+pad), vh/(h+pad)))`, `x = -(minX*zoom) + pad`, `y = -(minY*zoom) + pad`; keep the existing `onViewportChange` state so the controls still work. Add a "fit" hint in the empty state. |
| 1.4 | 430 px breaks the shell | `src/components/layout/AppShell.tsx`, `RepoTabs.tsx`, both list pages | Header becomes two rows below `md`: search + icons on row 1, `RepoTabs` on row 2 inside an `overflow-x-auto` strip with `whitespace-nowrap` (no wrapping labels). Hide "Open on GitHub"/shortcuts labels first, rate-limit badge collapses to a dot + count. In the lists, drop the *Opened* column below `md` and the *Comments* header text below `sm` so nothing clips. |

**Verification for Phase 1:** all four screens re-shot at 1280 dark, 1280 light, 430 px.
Network must show nodes; label chips must be legible in light theme; the phone header must show
all four tabs by scrolling, never clipping mid-word.

## Phase 2 — P1 navigation & commit page (one commit each)

| # | Item | Files |
|---|---|---|
| 2.1 | Deep-linkable files: `parseRoute` gains `filePath` + `branch` (`/:owner/:repo/blob/:branch/:path`), `routeToPath` emits it, `RepoBrowser` reads the route into its selected-file state and pushes the path on selection (replaceState, no reload) | `src/lib/parseRoute.ts`, `src/App.tsx`, `src/pages/RepoBrowser.tsx` |
| 2.2 | Commit page: auto-select the first changed file (and keep the picker usable) | `src/pages/CommitPage.tsx` |
| 2.3 | Commit page: metadata card — author/committer avatar, authored + committed dates, full message body, parents, "Browse repo at this commit" | `src/pages/CommitPage.tsx`, `src/pages/types/commit.ts` |
| 2.4 | Commit tree: show the full path in a `title` tooltip and add the same search box the code browser has | `src/pages/CommitPage.tsx` |
| 2.5 | PR + commit pages: restore `AppShell` + `RepoTabs` instead of the bespoke back-arrow bar (rate-limit badge, search, theme toggle come back for free) | `src/pages/PullRequestPage.tsx`, `src/pages/CommitPage.tsx`, `src/App.tsx` |

**Doc updates:** `README.md` route table gains the blob route; `docs/caching_work.md` notes that
file routes participate in the `blob` category unchanged.

## Phase 3 — Repos tab from IndexedDB (the new feature)

**Goal.** On the landing screen (logged out / "continue without login") and on the signed-in home
screen, a **Repos** tab lists every repository this browser has already loaded, worst-case offline,
with no GitHub request. Opening one is one click (and Enter with the keyboard).

**Why it is cheap and safe.** The `responses` store in `granarium-cache` already holds one record
per `repo_meta` fetch, keyed `"/api/github/<owner>/<repo>"`, each with `data`, `cachedAt`,
`expiresAt`. Expanding that into a repo index is a read-only projection: no schema bump, no
`DB_VERSION` change, no extra network traffic, and it still works when the entry has expired
(the repo is still something the user opened).

**Implementation**

1. `src/lib/cache.ts` — add `cacheListRecords(): Promise<CacheRecord[]>` (one `getAll()` on a
   readonly transaction; typed export of the record shape). Keep every existing consumer intact.
2. New `src/lib/repoIndex.ts`:
   ```ts
   export interface CachedRepo {
     owner: string; repo: string; fullName: string;
     description?: string; language?: string; stars?: number;
     private?: boolean; cachedAt: number; stale: boolean;
   }
   export async function listCachedRepos(): Promise<CachedRepo[]>
   ```
   - match `^/api/github/([^/]+)/([^/]+)$` only (never `/tree`, `/pulls`, blobs,
     `__rate_limit__`, or `/api/user/repos`);
   - prefer `data.full_name` for the label, `html_url`-free (no external links);
   - dedupe by `owner/repo`, sort by `cachedAt` desc, cap at 50;
   - `stale = Date.now() > expiresAt`.
3. New `src/components/repo/CachedRepos.tsx` — presentational list: language swatch (the only
   allowed hard-coded hex, from `meta.languages` when available), star count, `relative(cachedAt)`
   and a `stale` marker reusing `CacheBadge` semantics (`cached`/`stale` wording is already in
   `caching_work.md`). Rows are real `<button>`s, `aria-label` includes the full name, keyboard
   focus ring on `focus-visible`.
4. ~~`src/pages/LandingPage.tsx`~~ → `src/pages/HomePage.tsx` (the landing page was removed, see Phase 3.5) — a two-item tab strip
   **Repos** / **Presets** (`role="tablist"`, `aria-selected`, arrow-key support is not required but
   Tab order must be sane). *Repos* shows the cached list; empty state points at the search box.
   Presets keep the existing three entries. The old collapsed "Quick open" disclosure is removed —
   the review flagged it as a dead affordance.
5. `src/pages/HomePage.tsx` — same strip above the API repo list: **Recently opened** (cached,
   client-side, instant) / **Your repositories** (the existing `user_repos` fetch). Default tab:
   Recently opened when non-empty, else Your repositories.
6. `src/App.tsx` — pass `onNavigateRepo` into the home page (it currently only gets input/search),
   so a cached row can open a repo without going through the form.
7. `README.md` + `docs/caching_work.md` — document the repo index (a derived read of the
   `responses` store, not a new cache category) and note that it survives TTL expiry.

**Constraints honoured:** no new dependency; icons only from `@phosphor-icons/react`; surfaces use
`rounded-xl`/`bg-card`/`ring-border`; motion 300 ms `cubic-bezier(0.32,0.72,0,1)`; no request
fan-out (`/api/user/repos` stays exactly as it is, only fetched when its tab is active).

**Verification for Phase 3:** `tsc`, `lint`, then a browser pass that (a) opens two repos, (b)
reloads `/` and finds them in the Repos tab, (c) opens one from the tab, (d) confirms the tab is
populated for the signed-out path too, (e) clears IndexedDB and checks the empty state.

## Phase 3.5 — Home dashboard (shipped with Phase 3)

`/` is now a dashboard instead of a bare search box, for guests and signed-in users alike:

- `GET /api/user` → profile (name, avatar, bio, repo/follower/following counts) using the
  session token when present, else the server token; `viaSession` marks which one.
- `GET /api/user/notifications?per_page=20` → unread feed mapped to internal routes
  (`kind: issue|pull|…`, `number`, `repoOwner`/`repoName`); read-only, nothing is marked read.
- `pages/HomePage.tsx` renders inside `AppShell` — the same header as every repo page, so
  theme, logout, the GitHub link, shortcuts and the rate-limit badge are reachable from the
  dashboard too. The header hides its own search field here (`showSearch={false}`) because the
  page's quick-open form is the intended search; the strip shows Home as the active
  `HomeTab`. Below the header: greeting ("Hi, {name} 👋"), bio, identity badge, quick-open
  search, stat cards (repos / followers / following / cached here), **Messages**,
  then the **Recently opened | Your repositories** tabs. The API repo list is fetched only when
  its tab is opened; `/api/user/repos` now falls back to the server token like every other route.
- `components/home/QuickOpen.tsx` — the quick-open field suggests `owner/repo` matches from what the
  page already holds: the IndexedDB repo index plus the viewer's own repo list (cached entry wins a
  collision, and a tiny trailing icon says which). Focusing the field is what asks for the repo
  list, so the `user_repos` fetch happens on intent rather than on first paint. Rows are one
  hairline panel with no dividers or headings on purpose — it should not read like the repo-page
  lists. Keyboard: ↑/↓ move, Enter opens the highlighted (or first) match, Esc closes.
- `pages/LandingPage.tsx` was removed — its presets survive as chips in the empty
  "Recently opened" state.

## Phase 5 — Open a file in a local editor (shipped)

Decisions taken with the operator: **browser deep links**, **file viewer toolbar only**, and a
**configurable local repo root**.

- `src/lib/editorLinks.ts` — `readRepoRoot` / `writeRepoRoot` (localStorage `granarium:local-repo-root`),
  `resolveLocalPath(root, repo, path)`, `buildEditorUrl` (`vscode|cursor|zed` → `scheme://file/<abs>:<line>:<col>`),
  `buildNvimCommand`, `buildRelativeReference`.
- `src/components/code/OpenInEditor.tsx` — toolbar menu: root input (persisted), resolved path preview,
  VS Code / Cursor / Zed deep links (disabled until a root is set), "Neovim command" (copy, no scheme
  exists) and "copy owner/repo:path". Rendered through a portal and anchored to the viewer's right edge,
  re-measured every frame because the repo page shifts while it loads.
- `CodeViewer` also gained a focus-mode expand toggle; the expanded card is portalled to `document.body`
  because `position: fixed` inside the animated page wrapper is contained by its transform.
- `MarkdownViewer` gets the same menu (no expand toggle yet).

## Phase 4 — Deferred (tracked, not in this branch)

- PR conversation / review comments rendering (P1.10) — needs a comments panel on the PR page plus
  inline diff anchors; separate design pass.
- Diff no-wrap + middle-truncated file headers (P1.11).
- List filters (labels/author/sort) and PR row metadata (draft, review, diffstat) (P2.14–P2.15).
- Skeleton/empty-state polish (P2.16–P2.18), devtools bubble placement (P2.19).
- Shortcut discoverability surface (P2.20).

These move into `docs/HANDOVER.md` §9 with `⬜` status so the table stays honest.

---

## Commit plan

```
fix(commits): render the minus sign in the commit file summary
fix(issues): keep label chips readable in light theme
fix(network): fit the commit graph into the viewport instead of clipping it
fix(layout): stop the header and repo tabs clipping at phone widths
feat(commit): select the first changed file and show commit metadata
feat(repos): add a Repos tab backed by the IndexedDB cache
docs: record the UX review, this plan, and the updated route/caching notes
```

One logical change per commit, imperative mood, ≤72 chars, body explains *why* (per CLAUDE.md).
Docs land last so the status tables describe what actually shipped.

## Risks / notes

- **Network fit:** `@dagrejs/dagre` positions are in graph units and the `<ReactFlow>` pane is
  measured asynchronously — compute the fit inside a `requestAnimationFrame` after `setNodes`, and
  fall back to the previous heuristic if `nodes.length === 0`.
- **IndexedDB read cost:** `getAll()` on the `responses` store reads cached blobs too. Repos are
  usually a few hundred KB in total, but the tab render is lazy (only fetched when the tab is
  opened) and memoised per mount so a 5-item list never blocks first paint.
- **Untracked review artifacts:** `docs/UX_REVIEW.md` + `docs/ux-review/*.png` are committed as part
  of the docs commit (11 PNGs, ~3 MB). Say so before pushing if that is unwelcome.
- **`main` is already 1 commit ahead of `origin/main`** (`aa5ba40`); the push will publish that too.
