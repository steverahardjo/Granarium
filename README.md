# Granarium

A read-only GitHub frontend with a premium dev-tool aesthetic. Browse repositories, files, commits, and pull requests with syntax highlighting, file trees, diffs, and commit graph visualization.

## Features

- **Code browser** — Syntax highlighting via Shiki, file tree with `@pierre/trees`
- **File viewers** — Code, Markdown, images, audio, CSV/TSV tables, binary detection
- **Open in editor / focus mode** — toolbar menu for deep links (`vscode://`, `cursor://`, `zed://`) using a local repo root you set once, a Neovim copy-command fallback, and an expand toggle for full-viewport reading
- **Diff viewer** — Side-by-side diffs for commits and PRs with `@pierre/diffs`
- **Pull requests** — Infinite scroll PR list with state tabs, slide-in comments panel
- **Commit graph** — Interactive DAG visualization with React Flow, branch-colored nodes, zoom/pan
- **Branch/tag selector** — Switch branches, browse refs
- **Dark/light theme** — OLED black default, glass-morphism panels, purple/emerald accents
- **Home dashboard** — greeting, GitHub stats, unread messages, and a one-click list of every repo this browser has already opened (read straight from the IndexedDB cache)
- **Caching** — IndexedDB with TTL-based expiry per category
- **Failure handling** — a failed request replaces the skeleton with one classified error page (offline / unreachable / rate limit / auth / server) and auto-retries on reconnect
- **GitHub OAuth** — Optional login for higher rate limits

## Tech Stack

| Layer | Technology |
|-------|------------|
| Runtime | Bun 1.3 |
| UI | React 19, Tailwind CSS v4 |
| Syntax highlighting | Shiki |
| File tree | `@pierre/trees` |
| Diffs | `@pierre/diffs` |
| Commit graph | `@xyflow/react` + `@dagrejs/dagre` |
| Markdown | `marked` + `remark` |
| GitHub API | `@octokit/rest` |
| Cache | IndexedDB |
| Icons | `@phosphor-icons/react` |

## Setup

```bash
git clone https://github.com/your-org/granarium.git
cd granarium
bun install
```

Create a `.env` file:

```env
GITHUB_TOKEN=ghp_xxxxxxxxxxxx    # optional fallback for API calls
GITHUB_CLIENT_ID=xxxxx           # required for OAuth login
GITHUB_CLIENT_SECRET=xxxxx       # required for OAuth login
```

Run in development:

```bash
bun run dev
```

Build for production:

```bash
bun run build
bun run start
```

## Routes

| URL | Page |
|-----|------|
| `/` | Home — greeting, stats, messages, recently opened repos |
| `/owner/repo` | Repo browser (Code tab) |
| `/owner/repo/pulls` | Pull request list |
| `/owner/repo/pull/N` | Single pull request |
| `/owner/repo/commit/SHA` | Commit detail with diff |
| `/owner/repo/network` | Commit network graph |

## Architecture

**Server** — `src/index.ts` runs a `Bun.serve` with static HTML serving and API routes that proxy GitHub's REST API via Octokit. OAuth flow at `/api/auth/*`. Server-side modules in `src/lib/github/`.

**Client** — React 19 SPA with client-side routing via `history.pushState` + `parseRoute`. Pages lazy-loaded except RepoBrowser and NetworkGraphPage. Error boundaries at page and component level.

**Caching** — `src/lib/cache.ts` provides an IndexedDB store with TTL-based expiry. `cachedFetch` wraps `fetch` with a stale-while-revalidate strategy per category (repo meta, tree, blob, commits, pulls, branches, refs, commit graph): expired entries are served immediately as stale data and refreshed in the background, so revisits are instant. Auth status adjusts TTLs (shorter when authenticated, longer when not). Expired entries are retained for a 24h grace window before eviction. A global in-flight request counter (`src/lib/fetchBus.ts`) drives the top `LoadingBar` progress indicator.

**Error handling** — `src/lib/apiError.ts` classifies every failure as `offline`, `network`, `rate-limit`, `unauthorized`, `not-found`, `server`, or `unknown`. `cachedFetch` throws `ApiError` carrying the HTTP status and the server's `{ error }` message, `useApi` exposes `errorKind`, and `ApiErrorPage` renders one clear page per failure kind. Skeletons only render while a request is genuinely in flight; connection failures auto-retry on `window.online`, and stale cache keeps serving while the network is down.

**File viewer pipeline** — `getFileViewMode(ext)` returns a `FileViewMode` (`code`, `markdown`, `image`, `audio`, `table`, `binary`). `useFileSelection` fetches blob content and passes `FileState` to `FileViewerRouter`, which renders the appropriate viewer.

**Commit graph** — `GET /api/graph/:owner/:repo` fetches up to 5 pages of commits concurrently. Client builds `@xyflow/react` nodes/edges, runs `@dagrejs/dagre` layout (left-to-right), renders custom `CommitNode` components with avatar, SHA, message, author, and branch pills.

## Documentation

| Doc | Contents |
|-----|----------|
| `docs/error_handling.md` | Failure taxonomy, error pages, retry rules, server contract |
| `docs/caching_work.md` | Data inventory, IndexedDB schema, TTLs, rate-limit adaptation |
| `docs/HANDOVER.md` | Project snapshot + onboarding (dated; see the status banner) |
| `docs/PLAN.md`, `docs/PLAN_SEARCH.md` | Original architecture plans |

## Design

- Background: OLED black `#050505`
- Accents: purple `#8b5cf6`, emerald `#10b981`
- Typography: DM Sans (sans) + JetBrains Mono (mono)
- Panels: glass-morphism with low-opacity borders
- Font scale: 13px–40px across xs–4xl
