# Granarium — Command Palette + Codebase Search Plan

## 1. Overview

A `/`-triggered command palette overlay with fuzzy codebase search, repo switching, branch selection, and user lookup. The codebase is indexed on the client using a WASM SQLite database (sql.js + FTS5) for instant full-text search with content snippets.

---

## 2. Trigger & Overlay Behavior

| Aspect | Decision |
|---|---|
| Trigger key | `/` — global `keydown` listener on `document` |
| Suppress | Do NOT trigger when focus is in `<input>`, `<textarea>`, or `[contenteditable]` |
| Open transition | Fade in backdrop (100ms) + scale-up modal (200ms, `cubic-bezier(0.32,0.72,0,1)`) |
| Close | `Esc` key, click on backdrop, or after selecting a result |
| Search debounce | 100ms after last keystroke before running query |
| Active result | `↑` / `↓` arrow keys, mouse hover follows |
| Select | `Enter` or click — executes the result action |

---

## 3. Prefix Modes

The first space-delimited token determines the search mode. If the first character is `@`, the word before the first space is parsed as a mode prefix.

| Input | Mode | Data Source | Action on Select |
|---|---|---|---|
| `config.ts` (no prefix) | **Codebase search** | WASM SQLite FTS5 index | Open file in CodeViewer |
| `@repo react` | **Repo search** | `GET /api/search/repos?q=react` | Switch current repo |
| `@branch feat` | **Branch search** | `/api/github/:owner/:repo/refs` (cached) | Switch branch, refresh tree |
| `@user tanner` | **User search** | `GET /api/search/users?q=tanner` | Open GitHub profile (new tab) |
| `@file config` | **File search** (alt) | WASM SQLite — path-only search | Faster, no content match |

**Prefix parsing logic:**

```
input = "@repo react router"
  → first token starts with "@"
  → mode = "repo"
  → query = "react router"

input = "config.tsx"
  → no "@" prefix
  → mode = "codebase"
  → query = "config.tsx"
```

**Ambiguous prefixes** (`@r` matching both `@repo` and no known command):
- Match against known prefixes in order: `repo`, `branch`, `user`, `file`
- Shorter aliases: `@r` → repo, `@b` → branch, `@u` → user
- Any unknown `@` prefix falls through to codebase search

---

## 4. WASM SQLite Search Engine

### 4.1 Why sql.js

- SQLite compiled to WASM (~1.2 MB gzipped)
- FTS5 provides ranked full-text search with snippet extraction
- Loaded lazily via dynamic `import()`, never blocks the homepage
- Runs in a Web Worker — zero main-thread cost for indexing and searching
- In-memory per session — no persistence complexity

### 4.2 Schema

```sql
-- Full-text search index
CREATE VIRTUAL TABLE codebase USING fts5(
  path,
  content,
  tokenize='porter unicode61'
);

-- Progress tracking
CREATE TABLE files (
  path TEXT PRIMARY KEY,
  size INTEGER DEFAULT 0,
  indexed INTEGER DEFAULT 0
);
```

### 4.3 Indexing Pipeline

```
Repo loaded → FileTreePanel receives blobPaths (7,271 paths for facebook/react)
                  ↓
         Post { type: "init", paths } to Web Worker
                  ↓
         Worker: CREATE VIRTUAL TABLE codebase ...
         Worker: INSERT INTO files (path) all paths   ← instant (~15ms)
         Worker: reply { type: "ready" }
                  ↓
         Worker begins background content indexing:
         For each batch of 20 unindexed files:
           1. fetch /api/github/:owner/:repo/blob/:branch/:path
           2. INSERT INTO codebase (path, content) VALUES (?, ?)
           3. UPDATE files SET indexed = 1 WHERE path = ?
           4. reply { type: "progress", indexed, total }
         Continue until all files indexed or user leaves repo
```

**Content size limit:** First 32 KB per file. Prevents massive generated/minified files from bloating the index.

**Interruption:** If the user switches repos, the old worker is terminated and a new one starts.

### 4.4 Search Query

```sql
SELECT path,
       snippet(codebase, 2, '<mark>', '</mark>', '...', 40) AS excerpt,
       rank
FROM codebase
WHERE codebase MATCH ?
ORDER BY rank
LIMIT 20;
```

FTS5 `MATCH` supports:
- Prefix: `config*` → matches "config", "configuration", "configs"...
- Phrases: `"create route"` → exact phrase
- Boolean: `config AND route NOT deprecated`

**When index is incomplete** (background indexing still running):
- Only indexed files show in results
- Bottom of results bar shows: `Indexed 342 of 7,271 files — more results as indexing completes`
- User can still search among indexed files immediately

---

## 5. Architecture

### 5.1 File Map

```
src/
├── workers/
│   └── searchWorker.ts          # Web Worker — sql.js + FTS5 + fetch
├── components/
│   └── search/
│       ├── CommandPalette.tsx    # Overlay + keyboard handler + prefix parser
│       ├── SearchResult.tsx      # Single result row (icon + path + excerpt)
│       └── SearchModeHint.tsx    # "Search repos", "Search files..." mode indicator
├── lib/
│   ├── search.ts                 # searchRepos(), searchUsers() server functions
│   └── worker.ts                 # Worker message type definitions + createWorker()
├── App.tsx                       # Global / listener, shared worker ref, palettes state
├── components/files/
│   └── FileTreePanel.tsx         # Post init message to worker when blobPaths load
└── index.ts                      # New API routes: /api/search/repos, /api/search/users
```

### 5.2 Worker Message Protocol

```ts
// src/lib/worker.ts

export type WorkerOut =
  | { type: "init";   paths: string[]; owner: string; repo: string; branch: string }
  | { type: "search"; query: string; mode: "codebase" }
  | { type: "destroy" };

export type WorkerIn =
  | { type: "ready" }
  | { type: "progress";      indexed: number; total: number }
  | { type: "index-complete"; total: number }
  | { type: "search-results"; results: SearchResult[]; query: string }
  | { type: "error";          message: string };

export type SearchResult = {
  path: string;
  excerpt: string;     // HTML string with <mark> highlights
  score: number;        // FTS5 rank (lower is better)
};
```

### 5.3 Worker Lifecycle

```
App mounts → worker = null
  ↓
User searches a repo → FileTreePanel loads blobPaths
  ↓
  if (!worker) worker = createWorker()
  worker.postMessage({ type: "init", paths, owner, repo, branch })
  ↓
User presses / → CommandPalette opens
  → worker.postMessage({ type: "search", query, mode: "codebase" })
  → worker replies { type: "search-results", results }
  → CommandPalette renders results
  ↓
User switches repo → worker.postMessage({ type: "destroy" })
                   → worker.terminate()
                   → FileTreePanel creates new worker with new paths
```

---

## 6. API Routes (New)

### 6.1 Repo Search

```
GET /api/search/repos?q=react&page=1&per_page=8

Response:
{
  "repos": [
    {
      "full_name": "facebook/react",
      "description": "The library for web and native user interfaces.",
      "stargazers_count": 246547,
      "language": "JavaScript",
      "owner": { "login": "facebook", "avatar_url": "..." }
    }
  ],
  "total": 42891
}
```

Backed by: `octokit.rest.search.repos({ q, per_page, page })`

### 6.2 User Search

```
GET /api/search/users?q=tanner&page=1&per_page=8

Response:
{
  "users": [
    {
      "login": "tannerlinsley",
      "avatar_url": "...",
      "type": "User",
      "html_url": "https://github.com/tannerlinsley"
    }
  ],
  "total": 142
}
```

Backed by: `octokit.rest.search.users({ q, per_page, page })`

---

## 7. UI Specification

### 7.1 Layout

```
┌──────────────────────────────────────────────────────────┐
│  ░░░░░░░░░░░░░░  backdrop-blur-xl bg-black/70  ░░░░░░░░ │
│  ░░                                                     ░░
│  ░░  ┌───────────────────────────────────────────────┐ ░░
│  ░░  │                                               │ ░░
│  ░░  │  > query goes here █                         │ ░░
│  ░░  │  ─────────────────────────────────────────── │ ░░
│  ░░  │                                               │ ░░
│  ░░  │  MODE INDICATOR (e.g., "Search repos")       │ ░░
│  ░░  │                                               │ ░░
│  ░░  │  🔍  facebook/react ................ 247k ★  │ ░░  ← active
│  ░░  │  🔍  TanStack/router ............... 12k ★   │ ░░
│  ░░  │  🔍  vercel/ai ...................... 18k ★  │ ░░
│  ░░  │                                               │ ░░
│  ░░  │  ─────────────────────────────────────────── │ ░░
│  ░░  │  ↑↓ navigate   ↵ select   esc close          │ ░░
│  ░░  └───────────────────────────────────────────────┘ ░░
│  ░░                                                     ░░
│  ░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░
└──────────────────────────────────────────────────────────┘
```

### 7.2 States

| State | Rendering |
|---|---|
| **Empty** (no query) | Show recent searches (from localStorage, last 10) |
| **Loading** | Spinner in results area |
| **Results** | Scrollable list with active highlight |
| **No results** | "No files matching 'query'" — centered, subdued |
| **Indexing** | Progress bar + "Indexed 342 of 7,271 files" |
| **Error** | Red text with error message |

### 7.3 Codebase Search Result Row

```
┌──────────────────────────────────────────┐
│  📄 src/router/src/routeConfig.ts        │  ← file icon + path
│     ...the <mark>route</mark> tree is    │  ← excerpt with highlights
│     built from the file-based...         │
└──────────────────────────────────────────┘
```

- Font: `font-mono` for path, `text-[11px]` for excerpt
- Hover: `bg-white/[0.04]`
- Selected: `bg-white/[0.06]` with left accent bar (`w-0.5 bg-accent`)

### 7.4 Repo Search Result Row

```
┌──────────────────────────────────────────┐
│  📦  facebook / react           ★ 247k  │
│      The library for web and native...   │
│      JavaScript · Updated 2 hours ago    │
└──────────────────────────────────────────┘
```

### 7.5 Branch Search Result Row

```
┌──────────────────────────────────────────┐
│  🌿  feat/search-v2    (default: main)   │
│      Last commit: 3 days ago             │
└──────────────────────────────────────────┘
```

### 7.6 User Search Result Row

```
┌──────────────────────────────────────────┐
│  🧑  tannerlinsley     (User)            │
│      github.com/tannerlinsley            │
└──────────────────────────────────────────┘
```

### 7.7 CSS / Tokens

All styling uses existing Tailwind v4 tokens + Ethereal Glass design system:

```css
/* Modal shell */
.command-palette-backdrop {
  @apply fixed inset-0 z-[100] backdrop-blur-xl bg-black/70;
  animation: fade-in 100ms ease-out;
}

.command-palette-modal {
  @apply max-w-xl mx-auto mt-[15vh] rounded-2xl bg-[#0f0f0f]
         ring-1 ring-white/[0.08] shadow-2xl shadow-black/50 overflow-hidden;
  animation: scale-in 200ms cubic-bezier(0.32,0.72,0,1);
}

/* Input */
.command-palette-input {
  @apply w-full bg-transparent text-lg text-white/90 px-5 py-4
         placeholder:text-white/18 outline-none;
  caret-color: var(--accent);
}

/* Result row */
.command-palette-result {
  @apply flex items-start gap-3 px-5 py-2.5 text-sm cursor-pointer
         transition-colors duration-150;
}
.command-palette-result:hover {
  @apply bg-white/[0.04];
}
.command-palette-result[data-active="true"] {
  @apply bg-white/[0.06] border-l-[3px] border-l-accent;
}

/* Snippet mark highlights */
mark {
  @apply bg-accent/30 text-white/80 rounded-[2px] px-px;
}

/* Keyboard hints */
.command-palette-footer {
  @apply flex items-center gap-4 px-5 py-2 border-t border-white/[0.05]
         text-[10px] text-white/15;
}

@keyframes scale-in {
  from { opacity: 0; transform: scale(0.96) translateY(-8px); }
  to   { opacity: 1; transform: scale(1) translateY(0); }
}

@keyframes fade-in {
  from { opacity: 0; }
  to   { opacity: 1; }
}
```

---

## 8. Component State Machine

```
CommandPalette
├── closed
│   └── open → { mode: null, query: "", results: [], activeIndex: 0, status: "idle" }
│
├── open
│   ├── keystroke → debounce(100ms) → runQuery()
│   │   ├── query === ""       → status: "idle", show recents
│   │   ├── mode changes       → reset results, run new query
│   │   └── same mode          → refine results
│   │
│   ├── runQuery()
│   │   ├── mode: "codebase"   → worker.postMessage({ type: "search" })
│   │   ├── mode: "repo"       → fetch("/api/search/repos?q=" + query)
│   │   ├── mode: "branch"     → filter cached refs array
│   │   └── mode: "user"       → fetch("/api/search/users?q=" + query)
│   │
│   ├── ArrowUp   → activeIndex = max(0, activeIndex - 1)
│   ├── ArrowDown → activeIndex = min(results.length - 1, activeIndex + 1)
│   ├── Enter     → executeResult(results[activeIndex])
│   └── Escape    → close()
```

---

## 9. Dependency Changes

```bash
# Add
bun add sql.js

# Remove (already unused)
bun remove lucide-react
```

---

## 10. Files Changed / Added

| File | Action | Purpose |
|---|---|---|
| `src/workers/searchWorker.ts` | **New** | Web Worker — sql.js instance, FTS5 index, file content fetching |
| `src/components/search/CommandPalette.tsx` | **New** | Overlay UI, prefix parser, keyboard nav, debounced search |
| `src/components/search/SearchResult.tsx` | **New** | Individual result row per mode (file/repo/branch/user) |
| `src/lib/worker.ts` | **New** | Worker type definitions, `createWorker()` factory |
| `src/lib/search.ts` | **New** | `searchRepos()`, `searchUsers()` API functions |
| `src/lib/fileHandler.ts` | **Modify** | Already done — no changes needed |
| `src/components/files/FileTreePanel.tsx` | **Modify** | Post `{ type: "init" }` to worker when blobPaths load |
| `src/App.tsx` | **Modify** | Global `/` listener, CommandPalette state, worker lifecycle |
| `src/index.ts` | **Modify** | Add `/api/search/repos` and `/api/search/users` routes |
| `package.json` | **Modify** | Add `sql.js`, remove `lucide-react` |
| `PLAN_SEARCH.md` | **This file** | |

---

## 11. Implementation Order

| Step | What | Depends On |
|---|---|---|
| **1** | Add `sql.js` dependency | — |
| **2** | Create `src/lib/worker.ts` (types + factory) | — |
| **3** | Create `src/lib/search.ts` (repo/user search) | — |
| **4** | Add `/api/search/repos` + `/api/search/users` routes in `index.ts` | Step 3 |
| **5** | Create `src/workers/searchWorker.ts` (WASM DB + FTS5 + fetch) | Steps 1, 2 |
| **6** | Create `src/components/search/SearchResult.tsx` | — |
| **7** | Create `src/components/search/CommandPalette.tsx` (overlay + search) | Steps 2, 5, 6 |
| **8** | Wire into `src/App.tsx` (global listener + state) | Step 7 |
| **9** | Wire into `src/components/files/FileTreePanel.tsx` (init worker) | Step 5 |
| **10** | Remove `lucide-react` | — |
| **11** | Polish: animations, empty states, error handling, progress bar | Steps 7–9 |

---

## 12. Future Extensions

- **`@file` shortcut** — search only file names (faster, skips FTS5, uses files table)
- **`>` command mode** — palette commands like `> toggle theme`, `> copy clone url`
- **Recent files** — track recently opened files per repo, show when palette opens empty
- **Persistent index** — save SQLite DB to OPFS, reload on next visit (trade complexity for speed)
- **Cross-repo search** — index multiple repos, search across all of them
- **Symbol search** — parse source files for function/class/export symbols (needs Tree-sitter WASM)
