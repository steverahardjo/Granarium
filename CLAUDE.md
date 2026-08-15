
- **NEVER run `bun run dev` or start the dev server unless the user explicitly asks you to.** Build verification should use `bun build` or static analysis only.

Default to using Bun instead of Node.js.

- Use `bun <file>` instead of `node <file>` or `ts-node <file>`
- Use `bun test` instead of `jest` or `vitest`
- Use `bun build <file.html|file.ts|file.css>` instead of `webpack` or `esbuild`
- Use `bun install` instead of `npm install` or `yarn install` or `pnpm install`
- Use `bun run <script>` instead of `npm run <script>` or `yarn run <script>` or `pnpm run <script>`
- Use `bunx <package> <command>` instead of `npx <package> <command>`
- Bun automatically loads .env, so don't use dotenv.

## APIs

- `Bun.serve()` supports WebSockets, HTTPS, and routes. Don't use `express`.
- `bun:sqlite` for SQLite. Don't use `better-sqlite3`.
- `Bun.redis` for Redis. Don't use `ioredis`.
- `Bun.sql` for Postgres. Don't use `pg` or `postgres.js`.
- `WebSocket` is built-in. Don't use `ws`.
- Prefer `Bun.file` over `node:fs`'s readFile/writeFile
- Bun.$`ls` instead of execa.

## Testing

Use `bun test` to run tests.

### Test Workflow

After making code changes, you MUST run the project's test suite:
1. Check if a `"test"` script exists in `package.json` or if test files exist (`.test.ts`, `.test.tsx`).
2. If tests exist, run them with `bun test`. If any tests fail, fix them before considering the task complete.
3. If no tests exist, ask the user: *"No test suite found. Would you like me to create one before proceeding?"* Do not silently skip testing.
4. When tests are run, update or create relevant documentation (README, CLAUDE.md, etc.) to reflect the test command and any new test patterns introduced.

```ts#*.test.ts
import { test, expect } from "bun:test";

test("hello world", () => {
  expect(1).toBe(1);
});
```

## Frontend

Use HTML imports with `Bun.serve()`. Don't use `vite`. HTML imports fully support React, CSS, Tailwind.

Server:

```ts#index.ts
import index from "./index.html"

Bun.serve({
  routes: {
    "/": index,
    "/api/users/:id": {
      GET: (req) => {
        return new Response(JSON.stringify({ id: req.params.id }));
      },
    },
  },
  // optional websocket support
  websocket: {
    open: (ws) => {
      ws.send("Hello, world!");
    },
    message: (ws, message) => {
      ws.send(message);
    },
    close: (ws) => {
      // handle close
    }
  },
  development: {
    hmr: true,
    console: true,
  }
})
```

HTML files can import .tsx, .jsx or .js files directly and Bun's bundler will transpile & bundle automatically. `<link>` tags can point to stylesheets and Bun's CSS bundler will bundle.

```html#index.html
<html>
  <body>
    <h1>Hello, world!</h1>
    <script type="module" src="./frontend.tsx"></script>
  </body>
</html>
```

With the following `frontend.tsx`:

```tsx#frontend.tsx
import React from "react";
import { createRoot } from "react-dom/client";

// import .css files directly and it works
import './index.css';

const root = createRoot(document.body);

export default function Frontend() {
  return <h1>Hello, world!</h1>;
}

root.render(<Frontend />);
```

Then, run index.ts

```sh
bun --hot ./index.ts
```

For more information, read the Bun API docs in `node_modules/bun-types/docs/**.mdx`.

## Project: Granarium

A read-only GitHub frontend with premium dev-tool aesthetic. Browse repos, files, commits, and PRs with syntax highlighting, tree views, diffs, and table rendering.

### Tech Stack
- **Runtime**: Bun 1.3.x
- **UI**: React 19, Tailwind CSS v4
- **Code**: Shiki (syntax highlighting), `@pierre/trees` (file tree), `@pierre/diffs` (diff view)
- **GitHub API**: `@octokit/rest` via server-side API routes
- **Cache**: IndexedDB (via `src/lib/cache.ts` + `src/lib/cachedFetch.ts`), TTL-based with stale-while-revalidate (expired entries served instantly then refreshed in background; 24h grace before eviction)
- **Loading indicator**: `src/lib/fetchBus.ts` counts in-flight fetches; `src/components/ui/LoadingBar.tsx` renders a top progress bar driven by it
- **Devtools**: `@tanstack/react-devtools` (dev-only), 3 custom plugin panels
- **Routing**: Client-side via React state + `history.pushState`, parsed by `src/lib/parseRoute.ts`

### URL Routes
| URL Pattern | Page | Component |
|---|---|---|
| `/owner/repo` | Repo browser (Code tab) | `RepoBrowser` |
| `/owner/repo/pulls` | PR list | `PullListPage` |
| `/owner/repo/pull/N` | Single PR | `PullRequestPage` |
| `/owner/repo/commit/SHA` | Commit detail | `CommitPage` |
| `/owner/repo/network` | Commit graph | `NetworkGraphPage` |

### Design System
- **Background**: OLED black `#050505`
- **Accents**: Purple `#8b5cf6`, emerald `#10b981`
- **Typography**: DM Sans (sans) + JetBrains Mono (mono), Google Fonts loaded in `styles/globals.css`
- **Feel**: Ethereal glass-morphism panels, low opacity borders, dark-first
- **Font sizes** (in `globals.css`): `text-xs`→13px, `text-sm`→15px, `text-base`→17px, `text-lg`→19px, `text-xl`→22px, `text-2xl`→26px, `text-3xl`→32px, `text-4xl`→40px

### Key Architecture Patterns

**File Viewer Pipeline** (`src/lib/fileHandler.ts`):
- `getFileViewMode(ext)` → returns `FileViewMode` and optional metadata
- `shouldFetchContent(mode)` → determines if blob fetch is needed
- `useFileSelection` hook → fetches blob content, passes `FileState` to `FileViewerRouter`
- `FileViewerRouter` → renders appropriate viewer (CodeViewer, MarkdownViewer, ImageViewer, AudioViewer, TableRenderer, BinaryViewer)

**FileViewModes**: `"code"`, `"markdown"`, `"pdf"`, `"image"`, `"audio"`, `"table"`, `"binary"`
- `"table"` handles `.csv`, `.tsv`, `.tab` files via `TableRenderer` (auto-detect delimiter, quoted field support, capped at 2000 rows)

**Shared Tree Utilities** (used by `FileTreePanel`, `PullFileTree`, `CommitTreeSidebar`):
- `src/lib/treeStyles.ts` — `@pierre/trees` CSS overrides, `getTreeStyle()`
- `src/lib/treeUtils.ts` — `GIT_STATUS_MAP`, `FileLike`, `filesToPaths()`, `filesToGitStatus()`, `createDiffRowDecoration()`, `createSelectionHandler()`
- `src/components/files/TreeLoadingSkeleton.tsx` — shared loading skeleton

**Error Handling**:
- `ErrorBoundary` wraps App, CommitPage, PullRequestPage, file tree/viewer in RepoBrowser
- `ErrorPage` with variants: `404`, `error`, `crash`, `not-found-commit`, `not-found-pr`

**PR Comments Panel** (`src/pages/PullListPage.tsx`):
- Right slide-in panel (480px) showing issue comments with infinite scroll
- Shows both `comments` + `review_comments` counts on PR cards

**Shadcn Component**:
- `src/lib/utils.ts` exports `cn()` (clsx + tailwind-merge) for className merging
- `src/components/ui/table.tsx` — shadcn Table primitives

**Commit Network Graph** (`src/pages/NetworkGraphPage.tsx`):
- Renders interactive commit DAG using `@xyflow/react` (React Flow v12) + `@dagrejs/dagre` layout
- Fetches up to 500 commits via `/api/graph/:owner/:repo` (server fetches up to 5 pages × 100 concurrently)
- Branch/tag tip detection via `/api/github/:owner/:repo/refs` (existing endpoint)
- Custom `CommitNode` component: avatar, short SHA, message, author, branch pill with color
- `dagre.layout()` with `LR` (left-to-right) for horizontal git-like lanes
- Click node → navigate to `/owner/repo/commit/SHA`
- Styled: OLED dark canvas, purple accent edges, glass-morphism node cards
- Controls: zoom, pan, minimap (built-in React Flow)
- Read-only: `nodesDraggable={false}`, `nodesConnectable={false}`
- Cached as `"commit_graph"` category (2min auth / 10min unauth)

