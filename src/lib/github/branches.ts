import { createOctokit, getDefaultBranch } from "./server";

export async function getBranches(
  owner: string,
  repo: string,
  page: number,
  perPage: number,
  token?: string,
) {
  const api = createOctokit(token);
  const defBranch = await getDefaultBranch(owner, repo, token);
  const { data, headers } = await api.rest.repos.listBranches({
    owner,
    repo,
    page,
    per_page: perPage,
  });

  const linkHeader = headers.link ?? "";
  const hasNext = linkHeader.includes('rel="next"');

  const branches = data.map((b) => ({
    name: b.name,
    sha: b.commit.sha,
    is_default: b.name === defBranch,
    protected: b.protected,
    url: b.commit.url,
  }));

  return {
    branches,
    hasNext,
    page,
    default_branch: defBranch,
  };
}

export async function getBranchesTree(owner: string, repo: string, token?: string) {
  const api = createOctokit(token);
  const { data } = await api.rest.repos.listBranches({
    owner,
    repo,
    per_page: 100,
  });

  const defBranch = await getDefaultBranch(owner, repo, token);

  const branchNames = data.map((b) => ({
    name: b.name,
    sha: b.commit.sha,
    is_default: b.name === defBranch,
    protected: b.protected,
  }));

  const paths = branchNames.map((b) => b.name);

  return {
    paths,
    branches: branchNames,
    default_branch: defBranch,
    total: data.length,
  };
}
