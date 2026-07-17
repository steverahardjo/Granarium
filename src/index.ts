import { serve } from "bun";
import index from "./index.html";
import {
  getRepoMetadata,
  getRepoReadme,
  getRepoTree,
  getFileContent,
  getCommits,
  getSingleCommit,
  getCommitDiff,
  getIssues,
  getSingleIssue,
  getIssueComments,
  getIssueTimeline,
  getPulls,
  getSinglePull,
  getPullFiles,
  getPullCommits,
  getBranches,
  getBranchesTree,
  getBranchesAndTags,
} from "./lib/github";

function apiError(message: string, status: number = 500) {
  return Response.json({ error: message }, { status });
}

function intParam(value: string | null | undefined, fallback: number): number {
  if (value == null || value === "") return fallback;
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

const port = Number(process.env.PORT) || 3000;
const server = serve({
  port,
  routes: {
    "/api/hello": {
      async GET() {
        return Response.json({ message: "Hello from Granarium!" });
      },
    },

    "/api/github/:owner/:repo/readme": {
      async GET(req) {
        try {
          const { owner, repo } = req.params;
          const branch = new URL(req.url).searchParams.get("ref") ?? undefined;
          const readme = await getRepoReadme(owner, repo, branch);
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
          const tree = await getRepoTree(owner, repo, branch);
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
          const file = await getFileContent(owner, repo, filePath, branch);
          return Response.json(file);
        } catch (e: any) {
          return apiError(e.message, e.status ?? 500);
        }
      },
    },

    "/api/github/:owner/:repo/commits/:sha": {
      async GET(req) {
        try {
          const { owner, repo, sha } = req.params;
          const commit = await getSingleCommit(owner, repo, sha);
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
          const perPage = intParam(url.searchParams.get("per_page"), 30);
          const result = await getCommits(owner, repo, branch, page, perPage);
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
          const diff = await getCommitDiff(owner, repo, sha);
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
          const result = await getIssueTimeline(owner, repo, num, page, perPage);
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
          const result = await getIssueComments(owner, repo, num, page, perPage);
          return Response.json(result);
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
          const issue = await getSingleIssue(owner, repo, num);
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
          const result = await getIssues(owner, repo, state, page, perPage);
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
          const files = await getPullFiles(owner, repo, num);
          return Response.json(files);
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
          const result = await getPullCommits(owner, repo, num, page, perPage);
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
          const pr = await getSinglePull(owner, repo, num);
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
          const result = await getPulls(owner, repo, state, page, perPage);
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
          const result = await getBranchesTree(owner, repo);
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
          const result = await getBranches(owner, repo, page, perPage);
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
          const result = await getBranchesAndTags(owner, repo);
          return Response.json(result);
        } catch (e: any) {
          return apiError(e.message, e.status ?? 500);
        }
      },
    },

    "/api/github/:owner/:repo": {
      async GET(req) {
        try {
          const { owner, repo } = req.params;
          const metadata = await getRepoMetadata(owner, repo);
          return Response.json(metadata);
        } catch (e: any) {
          return apiError(e.message, e.status ?? 500);
        }
      },
    },

    "/*": index,
  },

  development: process.env.NODE_ENV !== "production" && {
    hmr: true,
    console: true,
  },
});

console.log(`🚀 Granarium running at ${server.url}`);
