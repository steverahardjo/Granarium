# Error Handling — Granarium

**Status:** implemented (`5a86b84 feat(errors): classified API failure pages`)
**Scope:** every request the client makes to `/api/*` (GitHub proxy, auth, rate limit)

---

## 1. The problem this solves

Before this work, a failed request left the UI in its loading state: the repo
header, file tree, commit list, and viewer each rendered their own skeleton
while the request had already died. There was nothing to tell the user whether
GitHub was down, the device was offline, the repo was private, or the quota was
spent — and no way to recover without a full reload.

Now: **a failed request never leaves a skeleton on screen.** A failure either

1. replaces the page with one clear error page (fatal — the screen has no usable
   content), or
2. replaces the affected panel with a short inline summary (non-fatal — other
   data is already rendered and stays visible).

Skeletons render **only while a request is genuinely in flight**.

---

## 2. Failure taxonomy

`src/lib/apiError.ts` classifies every thrown value into one of seven kinds.
Classification order matters — the first match wins.

| Kind | Trigger (in order) | Page title | Retry? | Notes |
|---|---|---|---|---|
| `offline` | `navigator.onLine === false` | You're offline | yes | Never hits the network; auto-recovers on `online` |
| `rate-limit` | message matches `rate limit` / `secondary rate` / `too many requests`, or HTTP 429 | GitHub rate limit reached | yes | Message from `cachedFetch` includes the reset window |
| `network` | `failed to fetch`, `fetch failed`, `ECONNREFUSED`, `ENOTFOUND`, `ETIMEDOUT`, `socket hang up`, `ERR_INTERNET_DISCONNECTED`, `certificate`/`TLS`, … | Can't reach GitHub | yes | Checked **before** status codes, so a 500 whose body says `fetch failed` is a connection problem, not a server bug |
| `not-found` | HTTP 404 | Not found | no | Repo 404s route to `NotFoundPage` instead |
| `unauthorized` | HTTP 401 / 403 | GitHub refused the request | no | Bad token, private repo, expired session |
| `server` | HTTP ≥ 500 (and not a network pattern) | GitHub is having trouble | yes | |
| `unknown` | anything else | Something went wrong | yes | Raw text shown as `detail` |

Every kind carries `title`, `message`, optional `hint`, optional `detail`
(mono, muted) and `retryable`. `detail` is suppressed for connection kinds so
users never see `Failed to fetch`.

---

## 3. Flow

```
fetch /api/...
   │
   ├─ HTTP error ──► responseToApiError()          (cachedFetch.ts)
   │                   ├ parse body → { error } | { message } | raw text (≤200 chars)
   │                   └ throw new ApiError(msg, { status })
   │
   ├─ network throw ─► throw new ApiError(e.message, { kind: offline | network })
   │
   ├─ quota spent ───► throw new ApiError("... resets in 12m", { kind: rate-limit })
   │
   └─ cache hit ─────► return cached payload (stale is fine while offline)

useApi
   ├─ on success      → data, statusCode = 200, errorKind = null
   └─ on failure      → error (raw), errorKind, statusCode = err.status ?? null
                        window "online" listener → refetch once back online
```

### 3.1 `src/lib/apiError.ts`

```ts
type ApiErrorKind =
  | "offline" | "network" | "rate-limit"
  | "unauthorized" | "not-found" | "server" | "unknown";

class ApiError extends Error { kind: ApiErrorKind; status: number | null }

classifyError(error, statusCode?): ApiErrorKind
describeApiError(error, statusCode?): ApiErrorCopy   // title/message/hint/detail/retryable
errorSummary(error, statusCode?): string             // title only — compact slots
isBrowserOffline(): boolean
isConnectionError(kind): boolean                     // offline | network
```

### 3.2 `src/lib/cachedFetch.ts`

- `responseToApiError(res)` keeps the HTTP status and unwraps the server's
  `{ error }` payload (falls back to raw text, truncated, then `HTTP <status>`).
- `fetchAndCache` wraps `fetch` itself, so a connection failure becomes
  `ApiError` instead of a bare `TypeError`.
- Quota exhaustion throws `rate-limit`; a device that is offline throws
  `offline` **after** the cache lookup, so cached pages still render offline.
- A non-JSON 200 body (e.g. a dev-server HTML error page) throws `server`.

### 3.3 `src/lib/useApi.ts`

Returns `{ data, error, errorKind, statusCode, loading, refetch, fromCache, stale, cachedAt }`.
Connection failures (`offline`/`network`) are retried automatically when the
browser regains connectivity; the manual `refetch()` still sets the cache-bypass
flag.

### 3.4 `src/components/ui/ErrorPage.tsx`

- `ErrorPage` — static variants (`404`, `error`, `crash`, `not-found-commit`,
  `not-found-pr`) plus the classified ones (`offline`, `network`, `rate-limit`,
  `unauthorized`).
- `ApiErrorPage` — takes the raw `error` + optional `statusCode`, calls
  `describeApiError`, maps the kind to a visual variant, and only renders
  **Try again** when the failure is retryable. `fullScreen` adds the mesh
  background for page-level takeovers.
- `ErrorBoundary` — unchanged React error boundary for render crashes.

---

## 4. Server contract

The client can only classify what the server tells it, so proxy routes must
preserve GitHub's status:

- Routes return `apiError(message, e.status ?? 500)` → `{ error: message }`.
- `src/lib/github/repos.ts` rethrows the original Octokit error. Previously it
  synthesised `new Error("Repository not found")`, which meant **every** failure
  — including GitHub being unreachable — arrived as `HTTP 500`.
- Consequence: 404 → `NotFoundPage`, 401/403 → auth page, no status + `fetch failed`
  → connection page.
- Octokit `after`/`error` hooks record `X-RateLimit-*` headers
  (`src/lib/github/rateLimit.ts`), exposed via `GET /api/rate-limit`.

---

## 5. UI rules

| Situation | Rendering |
|---|---|
| Request in flight | Skeleton |
| Request finished with data | Content (stale/fromCache shown with `CacheBadge`) |
| Fatal failure, no usable data | `ApiErrorPage` — full screen for page-level, in-panel for the viewer |
| Non-fatal failure, data on screen | `InlineError` with `errorSummary()` or a refresh banner |
| Invalid route / missing repo | `NotFoundPage` |
| Render crash | `ErrorBoundary` → `ErrorPage variant="crash"` |

Per surface:

| Surface | Fatal handling | Non-fatal handling |
|---|---|---|
| Repo browser (meta) | full-screen `ApiErrorPage` (App) | "showing the cached version" banner |
| File tree / branch tree | — | inline `Can't reach GitHub` etc. |
| File viewer | `ApiErrorPage` with **Retry** and **Go back** | — |
| Pull request | `ApiErrorPage` (PR + files retried together) | — |
| Commit | `ApiErrorPage` with retry | per-file content error |
| Issue / PR lists | `ApiErrorPage` when the first page fails | inline summary on pagination failure |
| Issue detail | `ApiErrorPage` when the issue fails | inline summary on timeline/comments failure |
| Commit network graph | `ApiErrorPage`, retries graph + refs | — |
| Home (user repos) | full-screen `ApiErrorPage` | — |

Retry semantics: the file viewer keeps the failed path selected so **Try
again** re-requests the same file (`retryFile` in `useFileSelection`); the PR
page retries the PR and its file list together.

---

## 6. Interaction with the cache

- Cache lookup happens **before** any offline/error path, so previously viewed
  pages keep working with no connection.
- Stale entries are served immediately and revalidated in the background; a
  failed revalidation is logged only (`[granarium-cache] REVALIDATE FAILED`) and
  never replaces visible content.
- When the quota is exhausted, no revalidation is attempted and `cachedFetch`
  throws `rate-limit` only if the key is also missing from the cache.
- Manual refresh (repo header) bypasses the cache by design.

See `docs/caching_work.md` for TTLs and the IndexedDB schema.

---

## 7. Verification

No test runner is wired up yet, so this was validated ad hoc:

```bash
bunx tsc --noEmit --ignoreDeprecations 6.0   # no new errors vs. baseline
bun run build

# classification table
bun -e 'import {describeApiError} from "./src/lib/apiError";
        console.log(describeApiError("API rate limit exceeded for 1.2.3.4.", 403));'

# end-to-end: serve dist/ with a fake API returning canned failures, then render
google-chrome --headless=new --virtual-time-budget=15000 --dump-dom http://localhost:PORT/facebook/react
```

Canned-response matrix that was checked in a headless browser:

| Server response | Rendered |
|---|---|
| 401 `Bad credentials` | GitHub refused the request |
| 403 `API rate limit exceeded for 1.2.3.4.` | GitHub rate limit reached |
| 404 `Not Found` | Repository not found (`NotFoundPage`) |
| 500 / 502 `fetch failed` | Can't reach GitHub |
| repo meta 200, tree/blob 502 | header renders, tree inline error, viewer error page with Retry — no skeletons |

---

## 8. Known gaps

- `src/lib/github/commits.ts` swallows list/search errors and returns
  `{ commits: [] }`, so a failed commit list looks like an empty repo rather
  than an error. Fixing it requires deciding which callers should surface the
  failure.
- `LatestCommitBar` renders `null` on error by design (the repo page already
  surfaces the failure above it).
- Suspense fallbacks (`PageFallback`) can still appear while a lazy route chunk
  loads; a chunk that fails to load surfaces through `ErrorBoundary`.
- No service worker, so a fully offline first visit has nothing to render.
- `src/lib/github/pulls.ts` and `NetworkGraphPage.tsx` carry pre-existing type
  errors unrelated to error handling.
