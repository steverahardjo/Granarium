# Caching Strategy — Granarium

## 1. Data inventory (every object type rendered by the frontend)

### 1.1 Auth session
- **Endpoint:** `GET /api/auth/session`
- **Shape:** `{ user: { login: string, avatar_url: string } | null }`
- **Volatility:** Changes only on login/logout
- **Cached:** No (must be fresh; logged-in flag stored in sessionStorage)

### 1.2 User repositories
- **Endpoint:** `GET /api/user/repos?per_page=50&sort=updated`
- **Shape:** `{ repos: Repo[], hasNext: boolean, page: number }`
- **Repo fields:** `id, name, full_name, description, private, stargazers_count, forks_count, language, updated_at, html_url, owner`
- **Auth:** Session token if present, otherwise the server token (guest mode)
- **Cache category:** `user_repos`
- **Fetched lazily:** only when the "Your repositories" tab is opened

### 1.2a User profile + notifications (home dashboard)
- **Endpoints:** `GET /api/user` → `{ user: UserProfile, viaSession: boolean }`;
  `GET /api/user/notifications?per_page=20` → `{ notifications: UserNotification[], viaSession }`
- **UserProfile fields:** `login, name, avatar_url, html_url, bio, company, location, blog, public_repos, public_gists, followers, following, created_at`
- **UserNotification fields:** `id, unread, reason, title, kind (issue|pull|discussion|commit|release|other), number, repoFullName, repoOwner, repoName, updatedAt, htmlUrl`
- **Auth:** Session token if present, otherwise the server token; `viaSession` tells the UI which identity the numbers belong to
- **Cache categories:** `user_profile`, `notifications`
- **Read-only:** nothing is ever marked as read, so the feed keeps matching GitHub

### 1.3 Repository metadata
- **Endpoint:** `GET /api/github/:owner/:repo`
- **Shape:** Full repo object + `languages` (byte counts) + `top_contributors`
- **Used fields:** `full_name, description, stargazers_count, forks_count, open_issues_count, default_branch, language, languages, license, updated_at, created_at, owner, subscribers_count, topics, html_url`
- **Cache category:** `repo_meta`

### 1.4 File tree
- **Endpoint:** `GET /api/github/:owner/:repo/tree/:branch`
- **Shape:** `{ sha: string, truncated: boolean, blobPaths: string[], total: number }`
- **Cache category:** `tree`

### 1.5 File blob
- **Endpoint:** `GET /api/github/:owner/:repo/blob/:branch/**`
- **Shape:** `{ type: "file"|"dir"|"other", path, name, sha, size, content, encoding, url }`
- **Blobs are content-addressed by SHA** — immutable once written
- **Cache category:** `blob` (longest TTL)

### 1.6 Commits list
- **Endpoint:** `GET /api/github/:owner/:repo/commits?branch&page&per_page&author&since&q`
- **Shape:** `{ commits: Commit[], hasNext: boolean, page: number }`
- **Commit fields:** `sha, message, author, committer (with avatar_url, login), stats (additions/deletions/total), html_url, parents`
- **Auth:** q param triggers search API; author triggers listCommits
- **Cache category:** `commits`

### 1.7 Single commit
- **Endpoint:** `GET /api/github/:owner/:repo/commits/:sha`
- **Shape:** Same commit shape + `files: CommitFile[]` (with patch, status, additions, deletions, raw_url, blob_url)
- **Cache category:** `commit_detail`

### 1.8 Commit diff
- **Endpoint:** `GET /api/github/:owner/:repo/commit/:sha/diff`
- **Shape:** `{ filename, status, additions, deletions, changes, patch, previous_filename, raw_url }[]`
- **Also covered by commit_detail**

### 1.9 Branches, tags, refs
- **Endpoint:** `GET /api/github/:owner/:repo/branches`
- **Endpoint:** `GET /api/github/:owner/:repo/branches/tree`
- **Endpoint:** `GET /api/github/:owner/:repo/refs`
- **Shapes:**
  - Branches: `{ name, sha, is_default, protected }[]`
  - Refs: `{ branches: RefItem[], tags: RefItem[] }`
  - Branch tree: `{ branches: BranchInfo[], default_branch, paths }`
- **Cache categories:** `branches`, `refs`

### 1.10 Pull requests
- **Endpoint:** `GET /api/github/:owner/:repo/pulls`
- **Endpoint:** `GET /api/github/:owner/:repo/pulls/:number`
- **Endpoint:** `GET /api/github/:owner/:repo/pulls/:number/files`
- **Shapes:** Similar to issues with additional fields: `draft, merged, mergeable, head/base, additions, deletions, changed_files`
- **Files:** `{ filename, status, additions, deletions, changes, patch, previous_filename, raw_url }[]`
- **Cache category:** `pulls`

### 1.11 Issues
- **Endpoint:** `GET /api/github/:owner/:repo/issues`
- **Endpoint:** `GET /api/github/:owner/:repo/issues/:number`
- **Endpoint:** `GET /api/github/:owner/:repo/issues/:number/comments`
- **Endpoint:** `GET /api/github/:owner/:repo/issues/:number/timeline`
- **Shapes:** Issue objects with `number, title, body, state, labels, assignees, milestone, reactions, comments`
- **Cache category:** `issues`

### 1.12 Raw media (images, audio, PDFs)
- **Served from:** `raw.githubusercontent.com` (not through Granarium backend)
- **Not cached** by our layer — browser handles via standard HTTP caching

---

## 2. Cache architecture

### 2.1 Storage: IndexedDB

```
Database: granarium-cache (v1)
Object store: responses (keyPath: "key")
```

Each record:
```ts
{
  key: string,        // normalized URL (pathname + sorted query params)
  data: unknown,      // parsed JSON response
  expiresAt: number,  // Date.now() + ttlMs — when the payload stops being served as fresh
  cachedAt: number    // Date.now() at write time — drives the CacheBadge age and the repo index order
}
```

`cachedAt` is optional on the type because records written before it was added
still exist in users' browsers; readers fall back to `null` rather than assuming it.

Special key `__rate_limit__` stores GitHub rate limit info.

### 2.2 Cache key design

Keys are normalized URLs (sorted query params, absolute). Example:

```
/api/github/facebook/react/tree/main
/api/github/facebook/react/commits?author=&page=1&per_page=20&since=
```

No auth token in the key — authenticated vs unauthenticated only affects TTL duration, not key namespacing. Private repo data is cached at the same keys; a fresh auth token from the server is used on every request.

### 2.3 Core operations (`src/lib/cache.ts`)

| Function | Description |
|----------|-------------|
| `cacheGet<T>(key)` | Read from IDB; returns `null` if missing or expired (auto-deletes expired) |
| `cacheGetStale<T>(key)` | Read without mutating: fresh records come back `stale: false`, expired ones `stale: true` with their `cachedAt` — the read that makes stale-while-revalidate possible |
| `cacheSet<T>(key, data, ttlMs)` | Write to IDB with expiry timestamp |
| `cacheDelete(key)` | Remove a single key |
| `cacheListRecords()` | Every record, expired included, with no TTL check and no eviction — backs the dashboard's repo index (see 6a) |
| `cacheClear()` | Purge all cached entries |
| `evictExpired()` | Delete records more than 24 h past `expiresAt`; returns the count (see 2.4) |
| `setAuthFlag(bool)` | Store authenticated flag in `sessionStorage` |
| `isAuthenticated()` | Read auth flag from `sessionStorage` |
| `getRateLimit()` | Read latest GitHub rate limit snapshot |
| `setRateLimit(info)` | Store rate limit snapshot |

### 2.4 Eviction

Expired and evicted are different states. An expired record stops being served as
fresh but is still read as *stale* — that is what makes stale-while-revalidate work.

- **Read-time eviction:** `cacheGet()` deletes an expired record and returns `null`.
  `cacheGetStale()` — the path `cachedFetch` uses — never deletes; it returns the payload
  with `stale: true`.
- **Delayed sweep:** `evictExpired()` only removes records that are more than a 24-hour
  grace window past `expiresAt` (`STALE_GRACE_MS` in `src/lib/cache.ts`). It runs on page
  load and every 5 minutes via `setInterval`, reclaiming storage for entries that are
  never re-requested without taking away payloads a stale read could still serve.
- **Capacity:** No explicit size cap. IndexedDB storage is limited by browser quota (~50-100 MB per origin). Blob/code content is the largest payload; TTL is long (15-30 min) but individual entries are typically <1 MB each.

---

## 3. TTL strategy

### 3.1 Rationale

GitHub rate limits dictate the TTL values:
- **Authenticated:** 5,000 requests/hour (~83 req/min) — generous, can afford shorter TTLs
- **Unauthenticated:** 60 requests/hour (1 req/min) — must cache aggressively

### 3.2 TTL table (milliseconds)

| Category | Authenticated | Unauthenticated | Rationale |
|----------|--------------|-----------------|-----------|
| `repo_meta` | 2 min | 10 min | Repo metadata rarely changes |
| `tree` | 2 min | 10 min | File tree tied to branch tip; changes on push |
| `blob` | 15 min | 30 min | Content-addressed by SHA; immutable |
| `commits` | 1 min | 5 min | Commit history changes frequently |
| `commit_detail` | 5 min | 15 min | Single commit never changes |
| `issues` | 1 min | 5 min | Issues/PRs update frequently |
| `pulls` | 1 min | 5 min | PRs update frequently |
| `branches` | 2 min | 10 min | Branch list changes slowly |
| `refs` | 2 min | 10 min | Same as branches |
| `user_repos` | 2 min | **0 (no caching)** | Profile dashboard; guest requests only work when the server token is set, and then they list *that* account's repos |
| `user_profile` | 2 min | 5 min | `/api/user` — name, avatar, repo/follower counts |
| `notifications` | 1 min | 2 min | `/api/user/notifications` — unread feed, newest first |

### 3.3 TTL selection logic

In `src/lib/cachedFetch.ts`:
```ts
export function getCacheTTL(category: CacheCategory): number {
  const c = TTL[category];
  return isAuthenticated() ? c.authenticated : c.unauthenticated;
}
```

When `user_repos` is requested without auth, TTL is 0 (no caching — `fetchAndCache`
skips the write). The request itself only succeeds when the server has
`GITHUB_TOKEN` set, and in that case it lists the token owner's repositories, not
the visitor's.

---

## 4. GitHub rate limit integration (implemented)

The GitHub API returns rate limit headers on every response:
```
X-RateLimit-Limit: 5000
X-RateLimit-Remaining: 4999
X-RateLimit-Reset: 1753276800
```

### 4.1 Capture
- `src/lib/github/server.ts` wires Octokit `after` and `error` hooks; both call
  `recordRateLimitHeaders()` in `src/lib/github/rateLimit.ts`, which keeps a
  process-wide snapshot (`limit`, `remaining`, `used`, `reset`). Error responses
  are included — GitHub sends quota headers on 401/403 too.
- `GET /api/rate-limit` exposes the snapshot; `src/lib/hooks/useRateLimit.ts`
  polls it (60 s + on window focus) and the result is persisted in IndexedDB via
  `setRateLimit()`.

### 4.2 Adaptation
1. Response headers are captured server-side into the snapshot (see 4.1).
2. The client polls the snapshot and persists it with
   `setRateLimit({ remaining, reset, limit })` for offline/next-load reads.
3. `rateLimitTTLMultiplier()` scales TTLs as the quota shrinks — ×3 below 50
   remaining (5 unauthenticated), ×5 below 10 (2), ×10 at zero.
4. When `remaining === 0`, `cachedFetch` skips background revalidation and, if
   the key is not cached, throws an `ApiError` of kind `rate-limit` carrying the
   reset window instead of spending a request.
5. `RateLimitBadge` in `AppShell` shows the remaining quota; the full-page
   version of the same message is the `rate-limit` error page (see
   `docs/error_handling.md`).

---

## 5. Cache bypass

`refetch()` on the `useApi` hook sets the bypass flag, so the next
`cachedFetch` call goes straight to the network. The repo header exposes this as
**Refresh** (`RepoHeader` → `metaRefetch`), and `CacheBadge` shows whether the
rendered payload came from cache, how old it is, and whether it is stale.

Failures stay readable in all cases: `cachedFetch` throws a typed `ApiError`
(status + server message), `useApi` exposes `errorKind`, and pages render one
classified error page instead of a skeleton — see `docs/error_handling.md`.

---

## 6. Files changed

| File | Change |
|------|--------|
| `src/lib/cache.ts` | **New.** IndexedDB core: get/set/delete/clear/evict, auth flag, rate limit tracking |
| `src/lib/cachedFetch.ts` | **New.** Fetch wrapper with TTL-per-category, normalized cache keys |
| `src/lib/useApi.ts` | Added optional `cache?: CacheCategory` param; uses `cachedFetch` when set |
| `src/lib/hooks/useFileSelection.ts` | Switched blob fetch to `cachedFetch("blob")` |
| `src/App.tsx` | Calls `setAuthFlag()` on session check |
| `src/pages/HomePage.tsx` | User repos fetch uses `cachedFetch("user_repos")` |
| `src/pages/PullRequestPage.tsx` | PR + files use `cachedFetch("pulls")` |
| `src/pages/CommitPage.tsx` | Commit + blob fetches use cache |
| `src/components/commits/CommitList.tsx` | Latest commit + infinite commit list use `cachedFetch("commits")` |
| `src/components/repo/BranchTagSelector.tsx` | Refs fetch uses `cachedFetch("refs")` |
| `src/components/files/FileTreePanel.tsx` | Tree fetch uses `cachedFetch("tree")` |
| `src/components/branches/BranchTreeView.tsx` | Branch tree fetch uses `cachedFetch("branches")` |
| `src/lib/rateLimit.ts` | **New.** Client-side rate-limit state, reset formatting, adaptive TTL multiplier |
| `src/lib/hooks/useRateLimit.ts` | **New.** Polls `/api/rate-limit` (60 s + on focus), falls back to the stored snapshot |
| `src/lib/github/rateLimit.ts` | **New.** Server-side snapshot captured from Octokit `after`/`error` hooks |
| `src/index.ts` | Added `GET /api/rate-limit`; routes propagate `e.status` from Octokit errors |
| `src/lib/apiError.ts` | **New.** Failure classification (`ApiError`, `classifyError`, `describeApiError`) |
| `src/components/ui/RateLimitBadge.tsx` | **New.** Remaining quota in the app shell |
| `src/components/ui/CacheBadge.tsx` | **New.** Cached-at age, stale marker, manual refresh |
| `src/components/ui/ErrorPage.tsx` | Classified error variants + `ApiErrorPage` |

---

## 6a. Derived reads: the repo index

`src/lib/repoIndex.ts` projects the repositories this browser has already opened
out of the same `responses` store — it is **not** a cache category:

- `cacheListRecords()` (in `cache.ts`) returns every record, expired ones included, without
  mutating the store (no eviction, no TTL check).
- `listCachedRepos()` keeps only keys matching `^/api/github/<owner>/<repo>$`, dedupes by
  canonical `full_name`, sorts by `cachedAt` desc and caps at 50.
- Entries stay listed after their TTL expires (marked `stale` in the UI) because "I opened this
  repo" does not stop being true when the payload goes stale.
- When IndexedDB is unavailable the list is empty — a shortcut list, never an error screen.

---

## 7. What's not yet cached

- Raw media (images, audio, PDFs) — served from `raw.githubusercontent.com`, browser handles HTTP caching
- Auth session (`/api/auth/session`) — intentionally not cached
- SSR/introspection data — these run server-side only and don't hit the frontend cache

---

## 8. Future: Edge caching & offline

- **Service Worker:** Could intercept all `/api/github/*` requests and serve from Cache API, enabling full offline browsing of previously visited repos.
- **Staleness badges:** Done — `CacheBadge` shows the cached-at age and a stale marker, with a manual Refresh next to it.
- **Background sync:** Partially done — connection failures (`offline`/`network`) auto-retry on `window.online`; periodic background revalidation of stale entries is still missing.
- **Offline reads:** Already work for visited pages because the error/offline path is checked *after* the cache lookup.
