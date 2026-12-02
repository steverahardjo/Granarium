# CLAUDE.md — working notes for agents

Granarium is a read-only GitHub browser. A Bun server (`src/index.ts`) serves the
React 19 SPA, proxies the GitHub API (`/api/github/*`, `/api/auth/*`) and holds the
token. There is no framework router and no react-query: routes are parsed by
`src/lib/parseRoute.ts`, data flows through `src/lib/cachedFetch.ts` into
`src/lib/useApi.ts` over the IndexedDB cache (`granarium-cache`).

## Commands

```bash
bun install          # deps (pinned Bun 1.4.5 in devDependencies — the build needs it)
bun run dev          # HMR dev server on :3000 (PORT overrides)
bun run lint         # eslint flat config, includes unused-imports
bunx tsc --noEmit    # types (tsconfig is strict-ish, noEmit)
bun run build        # static build via build.ts → dist/
bun run start        # production server over dist/
```

There is no test suite yet (`bun test` is unused) — do not claim tests passed.

## Where things live

| Area | Path |
|---|---|
| App state, route switch, auth gate | `src/App.tsx` |
| Repo chrome (search, tabs, theme, rate limit) | `src/components/layout/AppShell.tsx`, `RepoTabs.tsx` |
| Code browsing | `src/pages/RepoBrowser.tsx` + `components/files`, `components/code` |
| Issues / pulls | `src/pages/IssueListPage.tsx`, `PullListPage.tsx`, `IssuePage.tsx`, `PullRequestPage.tsx` |
| Issue metadata (types, status, fields, hierarchy, deps, linked PRs) | `src/lib/issueMetadata.ts`, `src/components/issues/IssueMeta.tsx`, `GET /issues/:n/meta` |
| Markdown | `src/components/markdown/*` |
| Keyboard model + command deck | `src/lib/keyboard/{types,dispatcher,store,useAppCommands}.ts`, `src/components/keyboard/CommandDeck.tsx` |
| Caching / API plumbing | `src/lib/cache.ts`, `cachedFetch.ts`, `useApi.ts`, `fetchBus.ts` |
| Server + API proxy | `src/index.ts`, `src/lib/github/*` |

## UI conventions

- Icons: `@phosphor-icons/react` only (`weight="bold"`, sized with `size-*` / `w-* h-*`
  classes). Do not add other icon packs.
- Surfaces: `rounded-xl`/`rounded-2xl`, `bg-card`, `ring-1 ring-border`; muted text via
  `text-muted-foreground/60..75`. No hard-coded hex colors except language swatches.
- Motion: 300 ms, `ease-[cubic-bezier(0.32,0.72,0,1)]`; no JS animation libraries.
- Repo-level navigation lives in `RepoTabs`; every repo page must render it from
  `AppShell`'s children so Home / Code / Pull Requests / Issues / Network are always reachable.
  The dashboard renders inside `AppShell` too (with `showSearch={false}`, since its hero
  quick-open is the search there).
- Keyboard: `Esc` leaves insert mode or dismisses the top layer, `:` enters kakoune mode (pinned
  toast, pointer locked by a transparent guard), `: ?` opens the deck, `q` leaves the mode.
  A command is only ever listed in the deck if it is registered in `lib/keyboard` *and* has a
  working handler — never document a key you have not bound.
- Repo identity comes from `RepoHeader` (`variant="full"` under the code browser,
  `variant="compact"` above list pages). Both share `RepoMeta` and `CacheBadge`.
- Lists use infinite scroll with an `IntersectionObserver` sentinel; keep the
  `max-h-[calc(100vh-…)]` scroll container pattern.

## Verification protocol (required)

Before saying a change is done:

1. `bunx tsc --noEmit` and `bun run lint` — both must be silent.
2. `bun run build` when you touched build config, `package.json`, or entry points.
3. **Look at it.** For anything visual, capture real screenshots of the changed
   routes and inspect them before reporting. The app is auth-gated, so click
   "Continue without login" first. A dev server is usually already running on
   `:3000` with HMR.
4. **Then ask the operator to confirm visually** — say which URLs/screens you
   captured, what you expected to see, and what you noticed. Do not declare a visual
   change finished on tooling output alone.

Minimal screenshot loop (no Playwright in this repo; Chrome + CDP via Bun works):

```bash
google-chrome --headless=new --disable-gpu --no-sandbox --hide-scrollbars \
  --remote-debugging-port=9222 --window-size=1500,950 about:blank &
# then: PUT http://127.0.0.1:9222/json/new?<url>, speak CDP over its webSocketDebuggerUrl
# (Page.navigate → Runtime.evaluate to click through the login gate →
#  Page.captureScreenshot), and read the PNG back with an image-capable tool.
```

Always check both the sidebar-open and sidebar-collapsed states for repo pages, and
dark theme at minimum (light theme via the header sun icon when color changed).

## Data & caching rules

- Read APIs only; never mutate GitHub state.
- `cachedFetch(key, name, {signal})` returns `{data, fromCache, stale, cachedAt}`; render
  `CacheBadge` from those values so the UI never hides that it served stale data.
- Rate limiting is real: unauthenticated is 60 req/h. Avoid extra request fan-out in
  code paths that already fetch. `/issues/:n/meta` is the reference pattern: the client
  forwards `subs`/`blocked`/`blocking`/`parent` counts as query hints so the server
  skips GitHub calls for relationships that are known to be empty.
- GraphQL (`src/lib/github/graphql.ts`) is for single-call cases REST cannot do (linked
  PRs). It needs a token and must degrade to `[]` without one.
- `@pierre/trees` prepared input is an opaque object — never serialize it (no
  server→client handoff, no JSON).

## Git

Conventional-commit subjects, imperative, ≤ 72 chars (`type(scope): summary`), body
explaining *why*. One logical change per commit. Keep `docs/HANDOVER.md`'s status
table honest when you close an item, and update `docs/error_handling.md` /
`docs/caching_work.md` when behavior there changes.

## Known gaps (don't mistake them for regressions you caused)

- Mobile navigation is missing; most pages are desktop-first (HANDOVER #8).
- Network graph frames its viewport as `x: -(maxX - innerWidth/3)` while zooming to
  `0.55`, so the canvas can render off-screen at large commit counts — suspect this
  before blaming layout edits when `/network` looks empty.
- `src/APITester.tsx` and most of `src/components/ui/*` (shadcn primitives) are unused
  template leftovers.
