import { serve } from "bun";
import path from "node:path";
import index from "./index.html";
import {
  getRepoMetadata,
  getRepoReadme,
  getRepoTree,
  getFileContent,
  getCommits,
  searchCommits,
  getSingleCommit,
  getCommitDiff,
  getCommitGraph,
  getIssues,
  getSingleIssue,
  getIssueComments,
  getIssueTimeline,
  getIssuePlanning,
  getLinkedPullRequests,
  getPulls,
  getSinglePull,
  getPullFilesPage,
  getPullCommits,
  getBranches,
  getBranchesTree,
  getBranchesAndTags,
  createOctokit,
  getRateLimitSnapshot,
  getUserProfile,
  getNotifications,
} from "./lib/github";
import {
  getAuthRedirectUrl,
  generateState,
  exchangeCodeForToken,
  fetchGitHubUser,
  createSessionCookie,
  clearSessionCookie,
  getSessionFromCookie,
  getAuthToken,
} from "./lib/auth";

function apiError(message: string, status: number = 500) {
  return Response.json({ error: message }, { status });
}

function intParam(value: string | null | undefined, fallback: number): number {
  if (value == null || value === "") return fallback;
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

const STATE_COOKIE = "granarium_oauth_state";

const isProduction = process.env.NODE_ENV === "production";
const distDir = path.resolve(import.meta.dir, "..", "dist");

/**
 * `bun run build` writes hashed chunks, CSS and SVGs to the root of `dist/`,
 * but the server only ever answered with the HTML shell. Every `/chunk-*.js`
 * request fell through to the SPA catch-all and came back as HTML, so
 * `bun run start` served a blank page. Serve the built files first, then fall
 * back to the shell so client-side routes keep working.
 */
async function serveBuiltAsset(pathname: string): Promise<Response | null> {
  const relative = decodeURIComponent(pathname).replace(/^\/+/, "");
  if (!relative || relative.includes("..")) return null;

  const file = Bun.file(path.join(distDir, relative));
  if (!(await file.exists())) return null;

  // Chunk names embed a content hash, so they are safe to cache forever.
  const hashed = /-[a-z0-9]{8,}\.(?:js|css|svg)$/.test(relative);
  return new Response(file, {
    headers: {
      "cache-control": hashed ? "public, max-age=31536000, immutable" : "public, max-age=300",
    },
  });
}

async function serveProductionShell(request: Request): Promise<Response> {
  const asset = await serveBuiltAsset(new URL(request.url).pathname);
  if (asset) return asset;

  const shell = Bun.file(path.join(distDir, "index.html"));
  if (await shell.exists()) return new Response(shell, { headers: { "cache-control": "no-cache" } });

  return new Response("No build found — run `bun run build` first.\n", {
    status: 500,
    headers: { "content-type": "text/plain;charset=utf-8" },
  });
}

const port = Number(process.env.PORT) || 3000;
const server = serve({
  port,
  idleTimeout: 30,
  routes: {
    "/api/hello": {
      async GET() {
        return Response.json({ message: "Hello from Granarium!" });
      },
    },

    "/api/rate-limit": {
      async GET() {
        return Response.json({ rateLimit: getRateLimitSnapshot() });
      },
    },

    "/api/auth/session": {
      async GET(req) {
        const session = getSessionFromCookie(req);
        if (!session) return Response.json({ user: null });
        return Response.json({
          user: {
            login: session.userLogin,
            avatar_url: session.avatarUrl,
          },
        });
      },
    },

    "/api/auth/login": {
      async GET() {
        const state = generateState();
        const url = getAuthRedirectUrl(state);
        return new Response(null, {
          status: 302,
          headers: {
            Location: url,
            "Set-Cookie": `${STATE_COOKIE}=${state}; HttpOnly; SameSite=Lax; Path=/; Max-Age=600`,
          },
        });
      },
    },

    "/api/auth/callback": {
      async GET(req) {
        const url = new URL(req.url);
        const code = url.searchParams.get("code");
        const state = url.searchParams.get("state");

        if (!code) return apiError("Missing code parameter", 400);

        const cookie = req.headers.get("cookie") || "";
        const stateMatch = cookie.match(new RegExp(`(?:^|;\\s*)${STATE_COOKIE}=([^;]*)`));
        const savedState = stateMatch?.[1];

        if (!state || state !== savedState) {
          return apiError("Invalid state parameter", 400);
        }

        const token = await exchangeCodeForToken(code);
        if (!token) return apiError("Failed to exchange code for token", 400);

        const ghUser = await fetchGitHubUser(token);
        if (!ghUser) return apiError("Failed to fetch GitHub user", 500);

        const sessionCookie = createSessionCookie({
          accessToken: token,
          userLogin: ghUser.login,
          avatarUrl: ghUser.avatar_url,
        });

        const clearStateCookie = `${STATE_COOKIE}=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0`;

        const headers = new Headers();
        headers.set("Location", "/");
        headers.append("Set-Cookie", sessionCookie);
        headers.append("Set-Cookie", clearStateCookie);
        return new Response(null, { status: 302, headers });
      },
    },

    "/api/auth/logout": {
      async GET() {
        const headers = new Headers();
        headers.set("Location", "/");
        headers.append("Set-Cookie", clearSessionCookie());
        return new Response(null, { status: 302, headers });
      },
    },

    "/api/user/repos": {
      async GET(req) {
        // Same rule as the rest of the app: a session token wins, and guest mode
        // falls back to the server token (see docs/error_handling.md).
        const token = getAuthToken(req);
        try {
          const url = new URL(req.url);
          const page = intParam(url.searchParams.get("page"), 1);
          const perPage = intParam(url.searchParams.get("per_page"), 30);
          const sort = url.searchParams.get("sort") ?? "updated";
          const api = createOctokit(token);
          const { data, headers } = await api.rest.repos.listForAuthenticatedUser({
            per_page: perPage,
            page,
            sort: sort as "created" | "updated" | "pushed" | "full_name",
          });
          const linkHeader = headers.link ?? "";
          const hasNext = linkHeader.includes('rel="next"');
          const repos = data.map((r) => ({
            id: r.id,
            name: r.name,
            full_name: r.full_name,
            description: r.description,
            private: r.private,
            stargazers_count: r.stargazers_count,
            forks_count: r.forks_count,
            language: r.language,
            updated_at: r.updated_at,
            html_url: r.html_url,
            owner: { login: r.owner.login, avatar_url: r.owner.avatar_url },
          }));
          return Response.json({ repos, hasNext, page });
        } catch (e: any) {
          return apiError(e.message, e.status ?? 500);
        }
      },
    },

    "/api/user": {
      async GET(req) {
        try {
          const token = getAuthToken(req);
          const profile = await getUserProfile(token);
          return Response.json({
            user: profile,
            // Guest mode is documented as "use the server token"; the client
            // surfaces which identity the numbers belong to.
            viaSession: Boolean(token),
          });
        } catch (e: any) {
          return apiError(e.message, e.status ?? 500);
        }
      },
    },

    "/api/user/notifications": {
      async GET(req) {
        try {
          const token = getAuthToken(req);
          const url = new URL(req.url);
          const perPage = intParam(url.searchParams.get("per_page"), 20);
          const notifications = await getNotifications(token, perPage);
          return Response.json({ notifications, viaSession: Boolean(token) });
        } catch (e: any) {
          return apiError(e.message, e.status ?? 500);
        }
      },
    },

    "/api/github/:owner/:repo/readme": {
      async GET(req) {
        try {
          const { owner, repo } = req.params;
          const url = new URL(req.url);
          const branch = url.searchParams.get("ref") ?? undefined;
          const token = getAuthToken(req);
          const readme = await getRepoReadme(owner, repo, branch, token);
          if (!readme) return apiError("No README found", 404);
          return Response.json(readme);
        } catch (e: any) {
          return apiError(e.message, e.status ?? 500);
        }
      },
    },

    "/api/github/:owner/:repo/tree/:branch": {
      async GET(req) {
        try {
          const { owner, repo, branch } = req.params;
          const token = getAuthToken(req);
          const tree = await getRepoTree(owner, repo, branch, token);
          return Response.json(tree);
        } catch (e: any) {
          return apiError(e.message, e.status ?? 500);
        }
      },
    },

    "/api/github/:owner/:repo/blob/**": {
      async GET(req) {
        try {
          const { owner, repo } = req.params;
          const url = new URL(req.url);
          const segments = url.pathname.split("/");
          const blobIdx = segments.indexOf("blob");
          if (blobIdx === -1) return apiError("Invalid path", 400);
          const branch = segments[blobIdx + 1];
          const filePath = segments.slice(blobIdx + 2).join("/");
          if (!branch || !filePath) return apiError("File path required", 400);
          const token = getAuthToken(req);
          const file = await getFileContent(owner, repo, filePath, branch, token);
          return Response.json(file);
        } catch (e: any) {
          return apiError(e.message, e.status ?? 500);
        }
      },
    },

    "/api/graph/:owner/:repo": {
      async GET(req) {
        try {
          const { owner, repo } = req.params;
          const url = new URL(req.url);
          const branch = url.searchParams.get("branch") ?? "";
          const maxPages = intParam(url.searchParams.get("max_pages"), 5);
          const token = getAuthToken(req);
          const commits = await getCommitGraph(owner, repo, branch, maxPages, token);
          return Response.json(commits);
        } catch (e: any) {
          return apiError(e.message, e.status ?? 500);
        }
      },
    },

    "/api/github/:owner/:repo/commits/:sha": {
      async GET(req) {
        try {
          const { owner, repo, sha } = req.params;
          const token = getAuthToken(req);
          const commit = await getSingleCommit(owner, repo, sha, token);
          return Response.json(commit);
        } catch (e: any) {
          return apiError(e.message, e.status ?? 500);
        }
      },
    },

    "/api/github/:owner/:repo/commits": {
      async GET(req) {
        try {
          const { owner, repo } = req.params;
          const url = new URL(req.url);
          const branch = url.searchParams.get("branch") ?? "";
          const page = intParam(url.searchParams.get("page"), 1);
          const perPage = intParam(url.searchParams.get("per_page"), 50);
          const author = url.searchParams.get("author") ?? undefined;
          const since = url.searchParams.get("since") ?? undefined;
          const until = url.searchParams.get("until") ?? undefined;
          const query = url.searchParams.get("q") ?? undefined;
          const token = getAuthToken(req);

          if (query) {
            const result = await searchCommits(owner, repo, query, page, perPage, token);
            return Response.json(result);
          }

          const result = await getCommits(owner, repo, branch, page, perPage, token, author, since, until);
          return Response.json(result);
        } catch (e: any) {
          return apiError(e.message, e.status ?? 500);
        }
      },
    },

    "/api/github/:owner/:repo/commit/:sha/diff": {
      async GET(req) {
        try {
          const { owner, repo, sha } = req.params;
          const token = getAuthToken(req);
          const diff = await getCommitDiff(owner, repo, sha, token);
          return Response.json(diff);
        } catch (e: any) {
          return apiError(e.message, e.status ?? 500);
        }
      },
    },

    "/api/github/:owner/:repo/issues/:number/timeline": {
      async GET(req) {
        try {
          const { owner, repo, number } = req.params;
          const url = new URL(req.url);
          const page = intParam(url.searchParams.get("page"), 1);
          const perPage = intParam(url.searchParams.get("per_page"), 30);
          const num = intParam(number, 0);
          if (!num) return apiError("Invalid issue number", 400);
          const token = getAuthToken(req);
          const result = await getIssueTimeline(owner, repo, num, page, perPage, token);
          return Response.json(result);
        } catch (e: any) {
          return apiError(e.message, e.status ?? 500);
        }
      },
    },

    "/api/github/:owner/:repo/issues/:number/comments": {
      async GET(req) {
        try {
          const { owner, repo, number } = req.params;
          const url = new URL(req.url);
          const page = intParam(url.searchParams.get("page"), 1);
          const perPage = intParam(url.searchParams.get("per_page"), 30);
          const num = intParam(number, 0);
          if (!num) return apiError("Invalid issue number", 400);
          const token = getAuthToken(req);
          const result = await getIssueComments(owner, repo, num, page, perPage, token);
          return Response.json(result);
        } catch (e: any) {
          return apiError(e.message, e.status ?? 500);
        }
      },
    },

    "/api/github/:owner/:repo/issues/:number/meta": {
      async GET(req) {
        try {
          const { owner, repo, number } = req.params;
          const num = intParam(number, 0);
          if (!num) return apiError("Invalid issue number", 400);
          const token = getAuthToken(req);
          const url = new URL(req.url);
          const hint = (name: string) => {
            const raw = url.searchParams.get(name);
            if (raw === null) return undefined;
            const n = Number(raw);
            return Number.isFinite(n) ? n : undefined;
          };
          const parentHint = url.searchParams.get("parent");
          const [planning, linkedPullRequests] = await Promise.all([
            getIssuePlanning(owner, repo, num, token, {
              subIssues: hint("subs"),
              blockedBy: hint("blocked"),
              blocking: hint("blocking"),
              parent: parentHint === null ? undefined : parentHint === "1",
            }),
            getLinkedPullRequests(owner, repo, num, token),
          ]);
          return Response.json({ ...planning, linkedPullRequests });
        } catch (e: any) {
          return apiError(e.message, e.status ?? 500);
        }
      },
    },

    "/api/github/:owner/:repo/issues/:number": {
      async GET(req) {
        try {
          const { owner, repo, number } = req.params;
          const num = intParam(number, 0);
          if (!num) return apiError("Invalid issue number", 400);
          const token = getAuthToken(req);
          const issue = await getSingleIssue(owner, repo, num, token);
          return Response.json(issue);
        } catch (e: any) {
          return apiError(e.message, e.status ?? 500);
        }
      },
    },

    "/api/github/:owner/:repo/issues": {
      async GET(req) {
        try {
          const { owner, repo } = req.params;
          const url = new URL(req.url);
          const state = url.searchParams.get("state") ?? "all";
          const page = intParam(url.searchParams.get("page"), 1);
          const perPage = intParam(url.searchParams.get("per_page"), 30);
          const token = getAuthToken(req);
          const result = await getIssues(owner, repo, state, page, perPage, token);
          return Response.json(result);
        } catch (e: any) {
          return apiError(e.message, e.status ?? 500);
        }
      },
    },

    "/api/github/:owner/:repo/pulls/:number/files": {
      async GET(req) {
        try {
          const { owner, repo, number } = req.params;
          const num = intParam(number, 0);
          if (!num) return apiError("Invalid PR number", 400);
          const url = new URL(req.url);
          const page = intParam(url.searchParams.get("page"), 1);
          const token = getAuthToken(req);
          const result = await getPullFilesPage(owner, repo, num, page, token);
          return Response.json(result);
        } catch (e: any) {
          return apiError(e.message, e.status ?? 500);
        }
      },
    },

    "/api/github/:owner/:repo/pulls/:number/commits": {
      async GET(req) {
        try {
          const { owner, repo, number } = req.params;
          const url = new URL(req.url);
          const page = intParam(url.searchParams.get("page"), 1);
          const perPage = intParam(url.searchParams.get("per_page"), 30);
          const num = intParam(number, 0);
          if (!num) return apiError("Invalid PR number", 400);
          const token = getAuthToken(req);
          const result = await getPullCommits(owner, repo, num, page, perPage, token);
          return Response.json(result);
        } catch (e: any) {
          return apiError(e.message, e.status ?? 500);
        }
      },
    },

    "/api/github/:owner/:repo/pulls/:number": {
      async GET(req) {
        try {
          const { owner, repo, number } = req.params;
          const num = intParam(number, 0);
          if (!num) return apiError("Invalid PR number", 400);
          const token = getAuthToken(req);
          const pr = await getSinglePull(owner, repo, num, token);
          return Response.json(pr);
        } catch (e: any) {
          return apiError(e.message, e.status ?? 500);
        }
      },
    },

    "/api/github/:owner/:repo/pulls": {
      async GET(req) {
        try {
          const { owner, repo } = req.params;
          const url = new URL(req.url);
          const state = url.searchParams.get("state") ?? "open";
          const page = intParam(url.searchParams.get("page"), 1);
          const perPage = intParam(url.searchParams.get("per_page"), 30);
          const token = getAuthToken(req);
          const result = await getPulls(owner, repo, state, page, perPage, token);
          return Response.json(result);
        } catch (e: any) {
          return apiError(e.message, e.status ?? 500);
        }
      },
    },

    "/api/github/:owner/:repo/branches/tree": {
      async GET(req) {
        try {
          const { owner, repo } = req.params;
          const token = getAuthToken(req);
          const result = await getBranchesTree(owner, repo, token);
          return Response.json(result);
        } catch (e: any) {
          return apiError(e.message, e.status ?? 500);
        }
      },
    },

    "/api/github/:owner/:repo/branches": {
      async GET(req) {
        try {
          const { owner, repo } = req.params;
          const url = new URL(req.url);
          const page = intParam(url.searchParams.get("page"), 1);
          const perPage = intParam(url.searchParams.get("per_page"), 50);
          const token = getAuthToken(req);
          const result = await getBranches(owner, repo, page, perPage, token);
          return Response.json(result);
        } catch (e: any) {
          return apiError(e.message, e.status ?? 500);
        }
      },
    },

    "/api/github/:owner/:repo/refs": {
      async GET(req) {
        try {
          const { owner, repo } = req.params;
          const token = getAuthToken(req);
          const result = await getBranchesAndTags(owner, repo, token);
          return Response.json(result);
        } catch (e: any) {
          return apiError(e.message, e.status ?? 500);
        }
      },
    },

    "/api/github/:owner/:repo/languages": {
      async GET(req) {
        try {
          const { owner, repo } = req.params;
          const token = getAuthToken(req);
          const api = createOctokit(token);
          const { data } = await api.rest.repos.listLanguages({ owner, repo });
          return Response.json(data);
        } catch (e: any) {
          return apiError(e.message, e.status ?? 500);
        }
      },
    },

    "/api/github/:owner/:repo": {
      async GET(req) {
        try {
          const { owner, repo } = req.params;
          const token = getAuthToken(req);
          const metadata = await getRepoMetadata(owner, repo, token);
          return Response.json(metadata);
        } catch (e: any) {
          return apiError(e.message, e.status ?? 500);
        }
      },
    },

    "/*": isProduction ? serveProductionShell : index,
  },

  development: process.env.NODE_ENV !== "production" && {
    hmr: true,
    console: true,
  },
});

console.log(`🚀 Granarium running at ${server.url}`);
