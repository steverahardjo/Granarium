import { Octokit } from "@octokit/rest";

const octokit = new Octokit({
  auth: process.env.GITHUB_TOKEN,
  userAgent: "granarium",
});

export { octokit };

export type OwnerRepo = { owner: string; repo: string };

export function parseOwnerRepo(params: { owner: string; repo: string }): OwnerRepo {
  return { owner: params.owner, repo: params.repo };
}

export async function getDefaultBranch(owner: string, repo: string): Promise<string> {
  const { data } = await octokit.rest.repos.get({ owner, repo });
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
