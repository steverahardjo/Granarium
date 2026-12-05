# Granarium — Project Handover

**Date:** July 17, 2026
**Branch:** `main`
**Commit:** `247c226` (initial)

> ### ⚠️ Snapshot — not current
> This document captures the project at the commit above. Since then OAuth,
> IndexedDB caching, rate-limit tracking, issue/PR pages, `@pierre/diffs`, the
> markdown renderer, and classified error handling have all shipped. For current
> behaviour read:
>
> - `docs/error_handling.md` — failure taxonomy, error pages, retry rules
> - `docs/caching_work.md` — cache schema, TTLs, rate-limit adaptation
> - `README.md` — features, routes, architecture summary
>
> Sections 8.5, 8.6 and 9 below are superseded; `git log --oneline` is the
> authoritative changelog.

---

## 1. What Is This

Granarium is a read-only GitHub frontend — a hyper-performant, stylish alternative to browsing repos on github.com. It consumes the GitHub REST API, renders repos/files/commits/diffs with server-proxied API calls, and follows a Linear-derived design-token system (`styles/globals.css`).

**No backend. No database.** Pure Bun + React + GitHub API.

---

## 2. Quick Start

```bash
bun install
bun run dev          # → http://localhost:3000

# Optional: add a GitHub token to bypass the 60 req/hr rate limit
echo 'GITHUB_TOKEN=ghp_...' > .env
```

```bash
# Production build
bun run build
bun run start
```

---

## 3. Tech Stack

| Layer | What | Why |
|---|---|---|
| Runtime | Bun 1.3.x | Native TS, HTML imports, built-in bundler, `.env` auto-load |
| Frontend | React 19 | SPA, `createRoot`, HMR via Bun |
| Styling | Tailwind CSS v4 | Utility-first, `@theme` inline tokens, `tw-animate-css` |
| API proxy | `Bun.serve()` routes | Server-side GitHub API calls, token hidden from client |
| GitHub SDK | `@octokit/rest` v22 | Tree-shakeable, fully typed REST client |
| File tree | `@pierre/trees` v1.0.0-beta.5 | Virtualized, path-first model, `complete` colored icons, `compact` density |
| Diff viewer | `@pierre/diffs` v1.2 (installed, not yet wired) | Shadow DOM, Shiki-based, side-by-side + unified |
| Syntax HL | `shiki` v4 | Powers `CodeViewer`, 30+ languages, `github-dark-default` theme |
| Markdown | `unified` + `remark-gfm` + `rehype-*` | Installed for README/issue/comment rendering (not yet wired) |
| Icons | `@phosphor-icons/react` v2 | Ultra-light 1px stroke, tree-shakeable |
| UI primitives | Radix UI (`label`, `select`, `slot`) + `class-variance-authority` | shadcn-style base components |

---

## 4. Project Structure

```
granarium/
├── src/
│   ├── index.ts                     # Bun.serve() entry — API routes + static serve
│   ├── index.html                   # HTML shell, loads frontend.tsx
│   ├── frontend.tsx                 # React root mount, HMR support
│   ├── App.tsx                      # Main app: search → header → layout
│   ├── index.css                    # Fluid mesh BG, layer overrides
│   ├── components/
│   │   ├── repo/
│   │   │   ├── RepoHeader.tsx       # Stars, forks, languages, topics, license
│   │   │   └── BranchTagSelector.tsx# Dropdown with branches + tags, search filter
│   │   ├── commits/
│   │   │   └── CommitList.tsx       # Infinite-scroll commit list + CommitCard
│   │   ├── branches/
│   │   │   └── BranchTreeView.tsx   # Custom branch tree (not wired in current layout)
│   │   ├── files/
│   │   │   └── FileTreePanel.tsx    # @pierre/trees wrapper — prepared input, icons
│   │   ├── code/
│   │   │   └── FileViewer.tsx       # Shiki CodeViewer — lazy highlighter singleton
│   │   └── ui/                      # shadcn-style primitives (button, card, input, select...)
│   └── lib/
│       ├── github/
│       │   ├── server.ts            # Octokit instance, shared helpers
│       │   ├── repos.ts             # Repo metadata, file tree, file content, refs (branches+tags)
│       │   ├── commits.ts           # Commit list + single commit + diff
│       │   ├── issues.ts            # Issues + comments + timeline
│       │   ├── pulls.ts             # PRs + files + PR commits
│       │   ├── branches.ts          # Branch list + branch tree
│       │   └── index.ts             # Barrel export
│       ├── fileHandler.ts           # File type heuristics (code / pdf / binary)
│       ├── useApi.ts                # Generic fetch hook (loading, error, refetch)
│       └── utils.ts                 # cn() helper (clsx + tailwind-merge)
├── styles/
│   └── globals.css                  # Tailwind v4 + Linear-derived tokens + Shiki overrides
├── build.ts                         # Bun build script (HTML entrypoints + tailwind plugin)
├── package.json
├── tsconfig.json
├── bunfig.toml                      # serve.static plugins + BUN_PUBLIC_* env
├── .env.example                     # GITHUB_TOKEN template
└── README.md                        # Project overview
```

_The tree above is the July snapshot: since then `lib/keyboard/`, `components/keyboard/`,
`components/home/`, `lib/repoIndex.ts` and the `docs/` plans were added, and `docs/PLAN.md`
was deleted (it described a TanStack Start stack the app never used)._

---

## 5. API Routes

All routes are server-proxied through `Bun.serve()` in `src/index.ts`. The GitHub token lives in `GITHUB_TOKEN` env var and never reaches the client.

| Route | Description | Paginated |
|---|---|---|
| `GET /api/github/:owner/:repo` | Repo metadata (stars, forks, languages, contributors) | — |
| `GET /api/github/:owner/:repo/readme` | README content (base64, query `?ref=branch`) | — |
| `GET /api/github/:owner/:repo/tree/:branch` | Recursive file tree — returns `blobPaths[]` | — |
| `GET /api/github/:owner/:repo/blob/:branch/**` | Single file content (decoded UTF-8) | — |
| `GET /api/github/:owner/:repo/commits` | Commit list (`?branch=&page=&per_page=`) | yes |
| `GET /api/github/:owner/:repo/commits/:sha` | Single commit with stats + files + patches | — |
| `GET /api/github/:owner/:repo/commit/:sha/diff` | Commit diff (files array with patches) | — |
| `GET /api/github/:owner/:repo/issues` | Issue list (`?state=all&page=&per_page=`) | yes |
| `GET /api/github/:owner/:repo/issues/:number` | Single issue | — |
| `GET /api/github/:owner/:repo/issues/:number/comments` | Issue comments | yes |
| `GET /api/github/:owner/:repo/issues/:number/timeline` | Issue timeline events | yes |
| `GET /api/github/:owner/:repo/issues/:number/meta` | Parent, sub-issues, dependencies (`?subs=&blocked=&blocking=&parent=` hints), linked PRs via GraphQL | — |
| `GET /api/github/:owner/:repo/pulls` | PR list (`?state=open&page=&per_page=`) | yes |
| `GET /api/github/:owner/:repo/pulls/:number` | Single PR | — |
| `GET /api/github/:owner/:repo/pulls/:number/files` | PR changed files with patches | — |
| `GET /api/github/:owner/:repo/pulls/:number/commits` | PR commits | yes |
| `GET /api/github/:owner/:repo/branches` | Branch list (`?page=&per_page=`) | yes |
| `GET /api/github/:owner/:repo/branches/tree` | Branches as path-tree (for file-tree visualization) | — |
| `GET /api/github/:owner/:repo/refs` | Combined branches + tags for dropdown | — |

Rate limit without token: 60 req/hr. With `GITHUB_TOKEN`: 5,000 req/hr.

---

## 6. Component Architecture

### 6.1 Layout (App.tsx)

```
┌────────────────────────────────────────┐
│  Sticky header: search bar + GH link  │
├────────────────────────────────────────┤
│  RepoHeader (full width)              │
├──────────────┬─────────────────────────┤
│ Left (300px) │ Right (flex-1)         │
│              │                        │
│ [Branch/Tag  │ CodeViewer / iframe    │
│  dropdown]   │                        │
│              │                        │
│ FileTree     │                        │
│ (@pierre/    ├────────────────────────┤
│  trees)      │ InfiniteCommitList     │
│              │                        │
└──────────────┴─────────────────────────┘
```

### 6.2 File Rendering Pipeline

`handleFileSelect(path)` in `App.tsx` calls `getFileViewMode()` from `src/lib/fileHandler.ts`:

```
path → getFileViewMode()
         ├── .pdf  → mode: "pdf"  → <iframe src="raw.githubusercontent.com/...">
         ├── .png,.jpg,etc. → mode: "binary" → "Cannot preview" message
         └── else → mode: "code" → fetch API → decode → CodeViewer (Shiki)
```

### 6.3 Key Component Details

**RepoHeader** — Full-width card with:
- Owner avatar + name, repo name, org/user badge
- Description, stats (stars, forks, default branch, license, last updated)
- Language bar (top 6 languages with color key + percentage)
- Topic pills
- `variant="compact"` renders the single-row form (avatar, owner/repo, description,
  cache badge) used above the issues and pull request lists

**Issue metadata** (`lib/issueMetadata.ts`, `components/issues/IssueMeta.tsx`) —
GitHub splits what Linear keeps on one issue into two layers, and the issue pages
render both: `status` (multi-stage planning status), `type` (Issue Type),
`issue_field_values` (Priority/Effort/Start/Target date or custom fields),
`state_reason`, labels, assignees, milestone, plus the hierarchy/dependency/linked-PR
endpoints in the `/issues/:number/meta` payload. List rows show type/status/priority,
sub-issue progress, blocked-by/blocking counts and milestone; the detail page keeps
the two-layer split in a sidebar (`Planning`/`People`/`Hierarchy`/`Dependencies`/
`Development`/`Details`). Iterations are a Projects-only field and would arrive as a
custom issue field; nothing is hard-coded to a project board.

**RepoTabs** (`components/layout/RepoTabs.tsx`) — The Home / Code / Pull Requests /
Issues nav. Home leads out of the repository to the dashboard, so leaving a
repo never depends on a page-level back button. Every repo page renders it inside
`AppShell`'s children and marks itself active, so the tabs are available from the code
browser, both lists and issue detail.

**BranchTagSelector** — Dropdown with:
- Fetches both branches and tags from `/api/github/:owner/:repo/refs`
- Search filter (fuzzy, case-insensitive)
- Sections: "Branches" (with `protected` badges) + "Tags"
- Click-outside-to-close
- Uses `GitBranch` / `Tag` Phosphor icons

**FileTreePanel** — @pierre/trees React wrapper:
- Fetches blob paths from API, calls `prepareFileTreeInput()` client-side
- `icons: { set: "complete", colored: true }` → 40+ file-type colored icons
- `search: true` → built-in tree search (hide-non-matches mode)
- `density: "compact"`, `initialVisibleRowCount: 25`, `overscan: 8`
- CSS custom property overrides for dark theme via Tailwind arbitrary properties

**InfiniteCommitList** — Virtual-scrolled:
- `IntersectionObserver` on sentinel div for infinite loading
- Each `CommitCard` shows: SHA (7 chars), message subject, author avatar, relative time, +/− stats
- Merge commits marked with `· merge` badge

**CodeViewer** — Shiki-based:
- Lazy singleton highlighter (`getHighlighter()` promise)
- `extensionToLang()` maps 25+ file extensions to language IDs
- Line numbers via CSS `counter()`
- Shows filename + line count in header bar

---

## 7. Design System

### 7.1 Color Tokens (`styles/globals.css`)

#### Dark Mode (default — `.dark` / `:root`)

| Token | Value | Usage |
|---|---|---|
| `--background` | `#08090a` | Page canvas |
| `--panel` | `#0f1011` | Sticky headers, sidebar |
| `--card` | `#191a1b` | Cards, popovers, code shells |
| `--secondary` | `#28282c` | Hover / pressed on a surface |
| `--foreground` | `#f7f8f8` | Primary text |
| `--text-body` / `--text-muted` / `--text-faint` | `#d0d6e0` / `#8a8f98` / `#62666d` | Text tiers |
| `--muted-foreground` | `#8a8f98` | Secondary text, labels |
| `--brand` | `#5e6ad2` | Indigo brand mark |
| `--accent` | `rgba(113,112,255,0.14)` | Accent tinted surfaces |
| `--accent-foreground` | `#b3b4ff` | Accent text |
| `--accent-hover` | `#828fff` | Accent solid (deck, active pills) |
| `--border` / `--border-strong` | `rgba(255,255,255,0.05)` / `0.08` | Hairlines |
| `--input` / `--ring` | `rgba(255,255,255,0.08)` / `0.16` | Field borders, focus rings |
| `--destructive` / `--success` / `--warning` | `#e5484f` / `#27a644` / `#f59e0b` | Status |
| `--radius` | `6px` | Base radius (legacy reads only) |

**Surface hierarchy (darkest → lightest):** `background` → `card`/`popover` → `muted` → `secondary`

#### Light Mode (`.light`)

| Token | Value | Usage |
|---|---|---|
| `--background` | `#f7f8f8` | Page canvas |
| `--panel` / `--card` | `#ffffff` | Panels, cards |
| `--secondary` / `--muted` | `#f3f4f5` | Subtle surfaces, hovers |
| `--foreground` | `#09090b` | Primary text |
| `--text-body` / `--text-muted` / `--text-faint` | `#2f3338` / `#52565e` / `#6b7075` | Text tiers |
| `--muted-foreground` | `#52565e` | Secondary text, labels |
| `--brand` | `#4f5ac4` | Indigo brand mark |
| `--accent` | `rgba(79,90,196,0.09)` | Accent tinted surfaces |
| `--accent-foreground` | `#4f5ac4` | Accent text |
| `--accent-hover` | `#5b5bd6` | Accent solid |
| `--border` / `--border-strong` | `rgba(0,0,0,0.08)` / `0.12` | Hairlines |
| `--input` / `--ring` | `rgba(0,0,0,0.12)` / `0.16` | Field borders, focus rings |
| `--destructive` / `--success` / `--warning` | `#d93d3d` / `#1f8f3a` / `#b7791f` | Status |

**Surface hierarchy (lightest → darkest):** `card`/`panel` → `background` → `secondary` → `muted`

#### Tailwind Mapping (`@theme inline`)

All tokens are mapped to Tailwind utilities via `@theme inline` in `globals.css`. Components should **never** use hardcoded colors — always use semantic classes:

```css
/* DO */
bg-card              text-foreground      border-border
bg-secondary         text-muted-foreground ring-border
bg-muted             text-muted-foreground/55
bg-popover

/* DON'T */
bg-[#080808]         text-white/90        ring-white/[0.04]
bg-white/[0.02]      text-white/50        border-white/[0.06]
```

Opacity modifiers on `text-*` tokens provide the granularity previously achieved with `text-white/NN`:

| Before (hardcoded) | After (token-based) | Visual |
|---|---|---|
| `text-white/90` | `text-foreground` | Primary text |
| `text-white/70` | `text-foreground/75` | Strong secondary |
| `text-white/50` | `text-muted-foreground` | Muted text |
| `text-white/25` | `text-muted-foreground/55` | Placeholder / subtle |
| `text-white/15` | `text-muted-foreground/35` | Very faint |

### 7.2 Patterns

- **Double-bezel cards:** outer shell (`bg-white/[0.02] ring-1 ring-white/[0.04] p-[1px] rounded-2xl`) with inner core (`bg-[#080808] rounded-[calc(1rem-1px)] p-4`)
- **Spring physics:** all transitions use `cubic-bezier(0.32,0.72,0,1)`, 300–700ms
- **Fade-up entry:** `animate-fade-up` class (opacity 0→1, translateY 12px→0, blur 2px→0)
- **Fluid mesh BG:** fixed pseudo-elements with radial purple/emerald gradients, 8s animation
- **Custom scrollbar:** 4px wide, `rgba(255,255,255,0.08)` thumb

---

## 8. Known Issues & Gotchas

### 8.1 Rate Limiting
Without `GITHUB_TOKEN`, the unauthenticated GitHub API rate limit is 60 req/hr. Every API call counts. During development, hitting this is easy. Add a token to `.env` to get 5,000 req/hr.

### 8.2 `@pierre/trees` Prepared Input
`prepareFileTreeInput()` returns an opaque object with internal markers. **Do not serialize it through JSON** (e.g. server → client). The current approach does preparation client-side in the `useTreePreparedInput` hook after fetching `blobPaths` from the API.

### 8.3 Bun Dev Server Port
Port 3000 is the default. If another process (e.g. Open WebUI) binds it, use `PORT=3099 bun run dev` to pick a different port. The `src/index.ts` reads `process.env.PORT`.

### 8.4 Old Dependencies
- `src/APITester.tsx` is a Bootstrap leftover from the template, not used outside `ui/select.tsx`
- the template `react.svg` / `logo.svg` files were deleted; brand art now lives in `public/granarium-*` (see §8.5)
- `components/ui/` shadcn primitives (`button`, `card`, `input`, `label`, `select`, `textarea`) are mostly unused — the app uses custom-styled components instead. `select.tsx` now uses `@phosphor-icons/react` like the rest of the app

### 8.5 Brand assets
`public/granarium-icon.{svg,png,jpeg}` is the app tile (favicon, apple-touch-icon,
login card, header mark) and `public/granarium-logo-{dark,light}.*` are full lockups for
surfaces outside the app. The header does **not** use the lockup files: their panel
background is baked in, so `components/brand/Brand.tsx` renders the tile plus a
`font-semibold` wordmark that inherits `--foreground` in both themes.

### 8.6 `@pierre/diffs` — wired
Integrated since this document was written: `src/components/code/DiffFileViewer.tsx`
renders commit and PR diffs (side-by-side or unified), fed by
`/api/github/:owner/:repo/commit/:sha/diff` and `/pulls/:number/files`.

### 8.6 Markdown rendering — wired
`src/components/markdown/MarkdownRenderer.tsx` + `MarkdownViewer.tsx` render
READMEs, issue bodies, PR descriptions, and comments through
`unified` → `remark-gfm` → `rehype-raw` → `rehype-sanitize`.

---

## 9. Next Steps

The original list below is kept for context. Status as of `5a86b84`:

| # | Item | Status |
|---|------|--------|
| 1 | Wire `@pierre/diffs` | ✅ shipped — `components/code/DiffFileViewer.tsx` |
| 2 | Markdown renderer | ✅ shipped — `components/markdown/*` |
| 3 | Issues/PRs UI | ✅ shipped — list + detail pages, infinite scroll |
| 4 | Error boundaries | ✅ shipped — page and panel level, plus classified error pages (`docs/error_handling.md`) |
| 5 | `lucide-react` cleanup | ✅ shipped — `ui/select.tsx` on `@phosphor-icons/react`, dep removed |
| 6 | GitHub OAuth | ✅ shipped — `src/lib/auth.ts`, `pages/LoginPage.tsx` |
| 7 | GraphQL hybrid | ⬜ not started — REST + 5-page commit fan-out still used |
| 8 | Responsive layout | 🟨 partial — header + repo tabs scroll on phones and list columns collapse; still no mobile navigation drawer |
| 9 | Service worker | ⬜ not started — offline reads only via IndexedDB cache |
| 10 | GitHub Checks API | ⬜ not started |
| 11 | Tests | ⬜ no test files; `bun test` is wired but unused |
| 12 | Home dashboard (`/`) — greeting, stats, messages, recently opened | ✅ shipped — `pages/HomePage.tsx`, `GET /api/user`, `GET /api/user/notifications`; 20/60/20 split — rail / repo list / inspector — where rows preview the card on hover and pin it on click (`components/home/RepoSplit.tsx`, `RepoInspector.tsx`, `RepoDetail.tsx`, `lib/repoEntry.ts`) |
| 13 | Repo shortcuts from the IndexedDB cache | ✅ shipped — `lib/repoIndex.ts`, `components/repo/CachedRepos.tsx` |
| 15 | Open in editor + viewer focus mode | ✅ shipped — `lib/editorLinks.ts`, `components/code/OpenInEditor.tsx`; deep links need a configured local repo root and the editor's URL handler |
| 14 | UX review follow-ups (P1/P2) | 🟨 partial — see `docs/UX_REVIEW.md`; file deep links, PR conversation, commit metadata card, diff no-wrap still open |
| 16 | Keyboard model + command deck (`:` mode, `: ?` guide, `g` sequences, `/` search) | ✅ shipped — `lib/keyboard/*`, `components/keyboard/CommandDeck.tsx`, `docs/PLAN_KEYBOARD.md`; kakoune mode echoes the played command as a toast, the code and markdown viewers' reading mode is `e` + a toolbar button (`lib/viewerExpansion.ts`); roving-list and the rest of the viewer keys are phases 2–3 |
| 17 | Home quick-open autocomplete over cached + own repos | ✅ shipped — `components/home/QuickOpen.tsx` |

Original priorities:

1. **Wire `@pierre/diffs`** — render commit/PR diffs in `components/code/DiffFileViewer.tsx`
2. **Markdown renderer** — README, issue bodies, PR descriptions, comments
3. **Issues/PRs UI** — infinite-scroll lists + detail views (API endpoints are ready)
4. **Error boundaries** — wrap the tree, code viewer, and commit list in error boundaries
5. **`lucide-react` cleanup** — remove from deps, replace any remaining usages
6. **GitHub OAuth** — optional login to increase rate limit per-user
7. **GraphQL hybrid** — use GitHub GraphQL for complex queries (commits + associated PRs)
8. **Responsive layout** — current layout is desktop-only
9. **Service worker** — offline caching for recently viewed repos
10. **GitHub Checks API** — CI status badges on commits/PRs

---

## 10. Environment Variables

| Variable | Required | Description |
|---|---|---|
| `GITHUB_TOKEN` | No | GitHub personal access token (public_repo scope sufficient) |
| `PORT` | No | Server port (default 3000) |
| `NODE_ENV` | No | `production` disables HMR + browser console |

---

## 11. Commands Reference

```bash
bun install          # Install dependencies
bun run dev          # Dev server with HMR (bun --hot src/index.ts)
bun run start        # Production server (NODE_ENV=production)
bun run build        # Static build with bun-plugin-tailwind (bun run build.ts)
bun test             # Bun test runner (no tests yet)
```
