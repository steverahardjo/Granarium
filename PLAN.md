# Granarium — Architecture & Implementation Plan

## 1. Vision

A hyper-performant, drop-dead stylish read-only frontend for GitHub repositories. Think "what if GitHub's UI was built by the Pierre Computer Company, with infinite scroll everywhere, branches rendered as file trees, and agency-tier visual design."

Granarium consumes the GitHub REST/GraphQL API. No backend. No database. Pure frontend firepower.

---

## 2. Tech Stack

| Layer | Library | Version | Rationale |
|---|---|---|---|
| Framework | TanStack Start | latest | SSR + SPA, Vite-powered, server functions |
| Router | @tanstack/react-router | latest | Type-safe, search-param validation, loader prefetch |
| Server state | @tanstack/react-query | v5 | Infinite queries, cache dedup, loader integration |
| Virtualization | @tanstack/react-virtual | v3 | `useVirtualizer` for infinite-scroll lists |
| Language | TypeScript | 5.x | Strict mode, end-to-end type safety |
| Package manager | Bun | latest | Native TS, fast installs, built-in test runner |
| Styling | Tailwind CSS | v4 | Utility-first + custom design tokens |
| Diff viewer | @pierre/diffs | ^1.2 | Shadow DOM, Shiki-based, GPU-accelerated |
| File tree | @pierre/trees | ^1.0.0-beta.5 | Path-first model, virtualized, React/SSR support |
| Syntax HL | shiki | latest | Powers file viewer + diffs, VS Code grammars |
| GitHub API | @octokit/rest | latest | Tree-shakeable, fully typed |
| Markdown | unified + remark/rehype | latest | README, issue, PR body rendering |
| Icons | @phosphor-icons/react | latest | Ultra-light 1px stroke, matches high-end aesthetic |
| Fonts | Geist + Geist Mono | — | Vercel's premium grotesk + monospace |
| Animations | CSS custom cubic-bezier | — | Spring physics, no JS animation deps |
| Deployment | AWS (Amplify / ECS) | — | SSR-capable, edge caching via CloudFront |

---

## 3. Route Map

```
/                                           → Homepage — search bar + trending repos
/$owner/$repo                               → Repo overview — README, stats, file tree
/$owner/$repo/tree/$branch/_splat           → File browser + file viewer (catch-all)
/$owner/$repo/commits/$branch               → Commit history (infinite scroll)
/$owner/$repo/commit/$sha                   → Single commit diff
/$owner/$repo/issues                        → Issues list (infinite scroll)
/$owner/$repo/issues/$number                → Single issue + comments
/$owner/$repo/pulls                         → Pull requests (infinite scroll)
/$owner/$repo/pull/$number                  → Single PR — diff, timeline, comments
/$owner/$repo/branches                      → Branch list visualized as file tree
/$owner/$repo/releases                      → Releases (infinite scroll)
/$owner/$repo/releases/tag/$tag             → Single release
```

**TanStack Router flat-file convention:**

```
src/routes/
├── __root.tsx
├── index.tsx                                # /
├── $owner.$repo.route.tsx                   # /$owner/$repo
├── $owner.$repo.tree.$branch.$.route.tsx    # /$owner/$repo/tree/$branch/**
├── $owner.$repo.commits.$branch.route.tsx   # /$owner/$repo/commits/$branch
├── $owner.$repo.commit.$sha.route.tsx       # /$owner/$repo/commit/$sha
├── $owner.$repo.issues.route.tsx            # /$owner/$repo/issues
├── $owner.$repo.issues.$number.route.tsx    # /$owner/$repo/issues/$number
├── $owner.$repo.pulls.route.tsx             # /$owner/$repo/pulls
├── $owner.$repo.pull.$number.route.tsx      # /$owner/$repo/pull/$number
├── $owner.$repo.branches.route.tsx          # /$owner/$repo/branches
├── $owner.$repo.releases.route.tsx          # /$owner/$repo/releases
└── $owner.$repo.releases.tag.$tag.route.tsx # /$owner/$repo/releases/tag/$tag
```

---

## 4. Data Flow

```
┌──────────┐    TanStack Query     ┌──────────────────┐    @octokit    ┌──────────────┐
│ Browser  │ ◄──────────────────► │ Server Functions  │ ◄───────────► │  GitHub API   │
│ (React)  │   infinite queries   │ (serverFn$)       │   REST/GraphQL │              │
└──────────┘                      └──────────────────┘               └──────────────┘
     │                                      │
     │  Route loader prefetch               │  token from env
     │  queryClient.ensureQueryData()        │  GITHUB_TOKEN
     ▼                                      ▼
┌────────────────────────────────────────────────────────┐
│              QueryClient (in-memory cache)             │
│  staleTime: repo meta 60s, files 2min, commits ∞     │
└────────────────────────────────────────────────────────┘
```

**Key principles:**
- Server functions (`createServerFn`) proxy all GitHub API calls. Access tokens never ship to the client.
- Route loaders call `queryClient.ensureQueryData()` — navigation waits until data is ready, then renders instantly.
- Infinite scroll lists use `useSuspenseInfiniteQuery` with cursor-based pagination.
- `preload="intent"` on all `<Link>` components for hover-prefetch.

---

## 5. Performance Strategy

### 5.1 Rendering

| Concern | Solution |
|---|---|
| First paint | SSR shell + loader-prefetched data via TanStack Start |
| SPA navigation | Loader cache hits → instant transitions |
| Large lists | `@tanstack/react-virtual` — only visible rows rendered |
| Large diffs | `@pierre/diffs` — Shadow DOM, virtualized lines |
| Large file trees | `@pierre/trees` — prepared input + virtualized rows |
| Markdown | Streamed progressively via `React.use()` + Suspense |
| Code blocks | Shiki runs server-side, ships only highlighted HTML |

### 5.2 Caching (TanStack Query staleTime)

| Query | staleTime | Rationale |
|---|---|---|
| Repo metadata | 60s | Changes rarely |
| File content | 2min | Accept slight staleness |
| Commit SHA data | Infinity | Immutable |
| Issues/PRs | 30s | May get new comments |
| README | 5min | Static until next commit |
| Branches | 60s | Changes with pushes |
| Releases | 5min | Rare updates |

### 5.3 Bundling

- Vite code-splits by route automatically via TanStack Router.
- `@pierre/diffs` and `@pierre/trees` are lazy-loaded per-route.
- Shiki WASM loaded on-demand; highlighter instance is a singleton.
- Phosphor icons tree-shaken — only imported icons bundled.

---

## 6. Component Architecture

```
src/components/
├── app/
│   ├── AppShell.tsx              # Root layout: nav + sidebar + outlet
│   ├── Navbar.tsx                # Floating glass pill nav (high-end skill)
│   ├── Sidebar.tsx               # Collapsible repo sidebar (when browsing)
│   ├── SearchBar.tsx             # Global search with cmd+k
│   └── ThemeToggle.tsx           # Light/dark with animated transition
│
├── repo/
│   ├── RepoHeader.tsx            # Owner/name, stars, forks, description
│   ├── RepoTabs.tsx              # Tab nav: Code, Issues, PRs, Commits, etc.
│   ├── RepoStats.tsx             # Stars, forks, watchers, language bar
│   ├── ReadmeRenderer.tsx        # Streamed markdown → HTML
│   └── CloneButton.tsx           # Copy clone URL with animation
│
├── files/
│   ├── FileTreePanel.tsx         # Wraps @pierre/trees React component
│   ├── FileViewer.tsx            # Code display with Shiki syntax HL
│   ├── FileBreadcrumb.tsx        # Path breadcrumb navigation
│   ├── BranchSelector.tsx        # Branch/tag dropdown
│   └── LineNumbers.tsx           # Gutter (if not using Pierre for code view)
│
├── diff/
│   ├── DiffViewer.tsx            # Wraps @pierre/diffs, side-by-side + unified
│   ├── DiffControls.tsx          # Mode toggle, file list, collapse/expand
│   └── DiffStats.tsx             # +X −Y line count, files changed
│
├── commits/
│   ├── InfiniteCommitList.tsx    # Virtual-scrolled commit list
│   ├── CommitCard.tsx            # Single commit: SHA, message, avatar, time
│   └── CommitGraph.tsx           # Branch/merge graph (simple SVG)
│
├── issues/
│   ├── InfiniteIssueList.tsx     # Virtual-scrolled issue list
│   ├── IssueCard.tsx             # Title, labels, assignee, comments count
│   ├── IssueTimeline.tsx         # Issue events: comments, closings, refs
│   ├── IssueComment.tsx          # Markdown comment with author badge
│   └── LabelBadge.tsx            # Colored issue/PR label badge
│
├── branches/
│   ├── BranchTreeView.tsx        # Branches rendered as file tree
│   └── BranchNode.tsx            # Individual branch tree node
│
├── markdown/
│   ├── MarkdownRenderer.tsx      # unified/remark pipeline
│   └── CodeBlock.tsx             # Shiki-highlighted code block
│
└── ui/
    ├── Card.tsx                  # Double-bezel nested card (high-end)
    ├── Button.tsx                # Pill CTA with button-in-button trailing icon
    ├── Badge.tsx                 # Eyebrow tag / pill badge
    ├── Input.tsx                 # Search input with glass aesthetic
    ├── Skeleton.tsx              # Loading skeleton (auto-animated)
    ├── Avatar.tsx                # User avatar with fallback
    └── Spinner.tsx               # Inline loading spinner
```

---

## 7. Design System (High-End Visual Design Skill)

### 7.1 Vibe Archetype — Ethereal Glass

- Background: Deep OLED black `#050505`, radial mesh gradients (subtle purple/emerald orbs)
- Cards: Vantablack glass with `backdrop-blur-2xl`, white/10 hairline borders
- Typography: Wide geometric grotesk (`Geist`), massive headings, generous tracking
- Depth: Nested "double-bezel" card architecture throughout

### 7.2 Layout Archetype — Asymmetrical Bento

- CSS Grid masonry with varying card spans (`col-span-8`, `col-span-4`)
- Large whitespace gaps (`gap-8`, `gap-12`)
- Mobile: collapses to single-column stack (`grid-cols-1`, `gap-6`)

### 7.3 Anti-Patterns (Banned)

- No Inter, Roboto, Arial fonts
- No Lucide/FontAwesome thick-stroked icons (Phosphor Light only)
- No `1px solid gray` borders
- No `shadow-md` or harsh drop shadows
- No sticky edge-to-edge navbars
- No `linear` or `ease-in-out` transitions

### 7.4 Component Directives

**Double-Bezel Architecture (all cards):**
```
outer shell: bg-white/5, ring-1 ring-white/10, p-1.5, rounded-[2rem]
  inner core: shadow-[inset_0_1px_1px_rgba(255,255,255,0.15)], rounded-[calc(2rem-0.375rem)]
```

**Button-in-Button Trailing Icons:**
```
rounded-full, px-6 py-3
  nested icon circle: w-8 h-8 rounded-full bg-white/10, group-hover:translate-x-1 group-hover:-translate-y-[1px]
```

**Motion:**
- Custom `cubic-bezier(0.32, 0.72, 0, 1)` for all transitions
- Staggered entry animations (fade + blur + translate-y)
- Magnetic button physics (`active:scale-[0.98]`)
- Floating glass pill nav detached from top (`mt-6 mx-auto w-max rounded-full`)

### 7.5 Typography Scale

| Token | Size | Weight | Tracking |
|---|---|---|---|
| Hero | `text-[4.5rem]` | 700 | `-0.02em` |
| H1 | `text-5xl` | 600 | `-0.01em` |
| H2 | `text-3xl` | 500 | 0 |
| Body | `text-base` | 400 | 0 |
| Code | `text-sm` | 400 | 0 (Geist Mono) |
| Eyebrow | `text-[10px]` | 500 | `0.2em` |

### 7.6 Color Tokens

```
--surface-0:    #050505  (page background)
--surface-1:    #0a0a0a  (card outer shell)
--surface-2:    #0f0f0f  (card inner core)
--surface-3:    #141414  (hover state)
--border:       rgba(255,255,255,0.08)
--border-hover: rgba(255,255,255,0.15)
--text-primary: #fafafa
--text-secondary: rgba(250,250,250,0.6)
--text-tertiary: rgba(250,250,250,0.35)
--accent:        #8b5cf6  (purple — radial gradient orb)
--accent-alt:    #10b981  (emerald — secondary orb)
```

---

## 8. Branch Tree Visualization

Branches are rendered as a navigable file tree using `@pierre/trees`:

1. Fetch all branch refs via `GET /repos/{owner}/{repo}/git/refs/heads`
2. Extract branch names (e.g., `feature/auth/oauth`, `fix/login-crash`, `main`)
3. Parse names as path segments → `feature/auth/oauth` becomes:
   ```
   feature/
     auth/
       oauth
   ```
4. Pass paths to `useFileTree({ paths })` or `prepareFileTreeInput()` for scale
5. Each leaf node links to `/$owner/$repo/tree/$branch`
6. Active branch is highlighted with the accent color
7. Git status simulation: branches ahead/behind main → `gitStatus` signals

---

## 9. Diff Viewer

Powered by `@pierre/diffs` (`^1.2`):

- **Layout modes**: Unified (stacked) and Split (side-by-side)
- **Change styles**: Classic +/− indicators, full-width backgrounds, vertical bars
- **Inline changes**: Character or word-level highlighting
- **Theming**: Inherits Shiki theme, auto light/dark
- **Custom headers**: File path, change stats, viewed toggle
- **Rendering model**: Shadow DOM + CSS Grid — fewer DOM nodes, 60fps scroll
- **Integration point**: `$owner.$repo.commit.$sha` and `$owner.$repo.pull.$number` routes

---

## 10. Infinite Scroll Architecture

All list routes (commits, issues, PRs, releases) follow the same pattern:

```
┌───────────────────────────────────────────────────┐
│ useSuspenseInfiniteQuery                          │
│   queryFn: fetchPage({ pageParam })               │
│   getNextPageParam: (lastPage) => lastPage.cursor │
│   initialPageParam: undefined                     │
├───────────────────────────────────────────────────┤
│ useVirtualizer                                    │
│   count: allRows.length                           │
│   estimateSize: () => 72                          │
│   getScrollElement: () => scrollContainerRef      │
│   overscan: 5                                     │
├───────────────────────────────────────────────────┤
│ Virtualized container                             │
│   totalSize → height                              │
│   virtualItems → render slice                     │
│   isFetchingNextPage → skeleton loader            │
└───────────────────────────────────────────────────┘
```

Cursor is GitHub's `Link` header `rel="next"` URL for REST, or `endCursor` + `hasNextPage` for GraphQL.

---

## 11. GitHub API Integration

### 11.1 Auth Strategy

```typescript
// app/lib/github/server.ts
import { Octokit } from '@octokit/rest'
import { createServerFn } from '@tanstack/react-start'

const octokit = new Octokit({
  auth: process.env.GITHUB_TOKEN,      // optional — 5000 req/hr
  // Falls back to unauthenticated (60 req/hr) if no token
})
```

### 11.2 Endpoints Used

| Feature | Endpoint |
|---|---|
| Repo info | `GET /repos/{owner}/{repo}` |
| File tree | `GET /repos/{owner}/{repo}/git/trees/{sha}?recursive=1` |
| File content | `GET /repos/{owner}/{repo}/contents/{path}?ref={branch}` |
| README | `GET /repos/{owner}/{repo}/readme` |
| Commits | `GET /repos/{owner}/{repo}/commits?sha={branch}&per_page=30` |
| Single commit | `GET /repos/{owner}/{repo}/commits/{sha}` |
| Issues | `GET /repos/{owner}/{repo}/issues?state=all&per_page=30` |
| Single issue | `GET /repos/{owner}/{repo}/issues/{number}` |
| Pulls | `GET /repos/{owner}/{repo}/pulls?state=all&per_page=30` |
| Single PR | `GET /repos/{owner}/{repo}/pulls/{number}` |
| PR files | `GET /repos/{owner}/{repo}/pulls/{number}/files` |
| Branches | `GET /repos/{owner}/{repo}/branches?per_page=100` |
| Releases | `GET /repos/{owner}/{repo}/releases?per_page=30` |
| Tags | `GET /repos/{owner}/{repo}/tags?per_page=100` |
| Search | `GET /search/repositories?q={query}` |

### 11.3 Rate Limit Handling

- TanStack Query's `retry` set to 2 with exponential backoff
- `retryDelay: (attempt) => Math.min(1000 * 2 ** attempt, 30000)`
- Show remaining rate limit in a subtle footer badge
- On 403 (rate limited), show a polite toast with reset time

---

## 12. Search

- Homepage search bar (`cmd+k` / `ctrl+k` keyboard shortcut)
- Searches repositories via `GET /search/repositories`
- Recent searches stored in `localStorage` (last 10)
- Results rendered as bento grid cards
- Route: redirects to `/?q={query}` or dedicated search page

---

## 13. Markdown Rendering

Using `unified` + `remark-gfm` + `rehype-highlight` pipeline:

- README files (streamed via Suspense)
- Issue/PR bodies
- Comments
- Release notes

Code blocks within markdown use Shiki for syntax highlighting (server-side).

---

## 14. State Management

| Scope | Tool |
|---|---|
| Server data | TanStack Query (all GitHub API data) |
| Route state | TanStack Router (search params, path params) |
| UI state | React Context + local state |
| Theme | CSS custom properties + `prefers-color-scheme` + persisted toggle |
| Recent searches | `localStorage` |

**No Zustand or Redux needed** — TanStack Query + Router cover all server and routing state.

---

## 15. Project Structure

```
granarium/
├── app/
│   ├── router.tsx                    # createRouter with route tree
│   ├── queryClient.ts                # Shared QueryClient singleton
│   ├── ssr.tsx                       # SSR entry (TanStack Start)
│   ├── client.tsx                    # Client hydration entry
│   ├── root.tsx                      # App shell: providers, theme, layout
│   └── routes/                       # File-based routes (see §3)
├── app/lib/
│   ├── github/
│   │   ├── server.ts                 # Octokit instance + server functions
│   │   ├── repos.queries.ts          # queryOptions for repos
│   │   ├── commits.queries.ts        # queryOptions + infinite query for commits
│   │   ├── issues.queries.ts         # queryOptions + infinite query for issues
│   │   ├── pulls.queries.ts          # queryOptions + infinite query for PRs
│   │   ├── refs.queries.ts           # Branches + tags
│   │   ├── content.queries.ts        # File trees + file content
│   │   ├── releases.queries.ts       # Releases
│   │   └── search.queries.ts         # Search
│   ├── markdown.ts                   # unified pipeline setup
│   └── utils.ts                      # Formatters, date, relative time
├── app/components/                   # Component tree (see §6)
├── app/styles/
│   ├── globals.css                   # Tailwind directives + @layer base
│   ├── tokens.css                    # Design tokens (colors, spacing, typography)
│   └── fonts.css                     # @font-face declarations for Geist
├── app/public/                       # Static assets
│   └── fonts/                        # Geist .woff2 files
├── app.config.ts                     # TanStack Start config
├── vite.config.ts                    # Vite config (aliases, plugins)
├── tailwind.config.ts                # Tailwind v4 config
├── tsconfig.json                     # TypeScript config (strict)
├── bun.lockb                         # Bun lockfile
├── package.json
├── .env.example                      # GITHUB_TOKEN (optional)
├── PLAN.md                           # This file
└── README.md                         # Project overview
```

---

## 16. Implementation Phases

### Phase 1 — Foundation (Week 1)
- [ ] Scaffold TanStack Start project with Bun
- [ ] Configure Tailwind v4 + design tokens
- [ ] Set up Octokit server functions
- [ ] Build AppShell, Navbar, ThemeToggle (high-end design)
- [ ] Create base UI components (Card, Button, Badge, Input)
- [ ] Homepage with search bar

### Phase 2 — Repo Browser (Week 2)
- [ ] `/$owner/$repo` — repo overview + README + stats
- [ ] `/$owner/$repo/tree/$branch/_splat` — file browser (`@pierre/trees`) + file viewer (Shiki)
- [ ] Branch selector dropdown
- [ ] File breadcrumbs
- [ ] Markdown renderer for README

### Phase 3 — Commits & Diffs (Week 2–3)
- [ ] `/$owner/$repo/commits/$branch` — infinite scroll commit list
- [ ] `/$owner/$repo/commit/$sha` — diff viewer (`@pierre/diffs`)
- [ ] Commit graph visualization

### Phase 4 — Issues & PRs (Week 3)
- [ ] `/$owner/$repo/issues` — infinite scroll issue list
- [ ] `/$owner/$repo/issues/$number` — issue timeline + comments
- [ ] `/$owner/$repo/pulls` — infinite scroll PR list
- [ ] `/$owner/$repo/pull/$number` — PR diff + timeline + file list

### Phase 5 — Branches & Releases (Week 4)
- [ ] `/$owner/$repo/branches` — branch tree visualization (`@pierre/trees`)
- [ ] `/$owner/$repo/releases` — releases list
- [ ] `/$owner/$repo/releases/tag/$tag` — single release

### Phase 6 — Polish (Week 4+)
- [ ] Entry/scroll animations (high-end skill motion directives)
- [ ] Responsive audit (mobile collapse)
- [ ] Keyboard shortcuts
- [ ] Loading skeletons
- [ ] Error boundaries
- [ ] Rate limit indicator
- [ ] OpenGraph meta tags
- [ ] PWA manifest
- [ ] AWS deployment pipeline

---

## 17. Deployment (AWS)

| Service | Purpose |
|---|---|
| AWS Amplify / ECS Fargate | Host SSR app (Node.js runtime) |
| CloudFront | CDN + edge caching for static assets |
| Route 53 | DNS |
| ACM | SSL certificate |
| S3 | Static asset origin (fonts, images) |

Bun runs the server in production. Start command: `bun run build && bun run start`.

---

## 18. Development Commands

```bash
bun install              # Install dependencies
bun run dev              # Start dev server (Vite HMR)
bun run build            # Production build
bun run start            # Start production server
bun run lint             # ESLint
bun run typecheck        # TypeScript check
bun test                 # Bun test runner
```

---

## 19. Open Questions / Future

- **OAuth flow** — optional GitHub login to increase rate limit from 60 → 5000 req/hr for users without a server token
- **GraphQL hybrid** — use GitHub GraphQL API for complex queries (commits + associated PRs in one call)
- **CI status** — GitHub Checks API for commit/PR status badges
- **Code search** — repository-level code search via GitHub's code search API
- **Responsive mobile** — full mobile-first audit with bottom sheet navigation
- **Offline support** — service worker caching for recently viewed repos
- **WebSocket** — live issue/PR updates (GitHub doesn't offer real-time, so polling fallback)
