import { Octokit } from "@octokit/rest";

export function createOctokit(token?: string): Octokit {
  return new Octokit({
    auth: token || process.env.GITHUB_TOKEN,
    userAgent: "granarium",
  });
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
