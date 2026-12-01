import { Octokit } from "@octokit/rest";
import { recordRateLimitHeaders } from "./rateLimit";

export function createOctokit(token?: string): Octokit {
  const api = new Octokit({
    auth: token || process.env.GITHUB_TOKEN,
    userAgent: "granarium",
  });

  // Keep a process-wide snapshot of GitHub's rate-limit headers so the client
  // can adapt its cache TTLs and surface an indicator.
  api.hook.after("request", (result) => {
    const headers = (result as { headers?: Record<string, string | number | undefined> }).headers;
    recordRateLimitHeaders(headers);
  });

  // Error responses (401/403/404…) also carry quota headers and must be
  // captured — GitHub does not include them only on success.
  api.hook.error("request", (error) => {
    const headers = (error as {
      response?: { headers?: Record<string, string | number | undefined> };
    }).response?.headers;
    recordRateLimitHeaders(headers);
    throw error;
  });

  return api;
}

const octokit = createOctokit();
export { octokit };

export type OwnerRepo = { owner: string; repo: string };

export function parseOwnerRepo(params: { owner: string; repo: string }): OwnerRepo {
  return { owner: params.owner, repo: params.repo };
}

export async function getDefaultBranch(owner: string, repo: string, token?: string): Promise<string> {
  const api = createOctokit(token);
  const { data } = await api.rest.repos.get({ owner, repo });
  return data.default_branch;
}

export function paginationParams(url: URL) {
  return {
    page: parseInt(url.searchParams.get("page") ?? "1"),
    per_page: parseInt(url.searchParams.get("per_page") ?? "30"),
  };
}

export function branchParam(url: URL, defaultBranch: string): string {
  return url.searchParams.get("branch") ?? defaultBranch;
}

export function normalizeQueryParam(value: string | null, fallback: string): string {
  return value || fallback;
}
