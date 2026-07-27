import { createOctokit, getDefaultBranch } from "./server";

export interface GraphCommit {
  sha: string;
  message: string;
  author: {
    name: string;
    email: string;
    date: string;
  };
  committer: {
    name: string;
    email: string;
    date: string;
    avatar_url: string | undefined;
    login: string | undefined;
  };
  parents: string[];
  html_url: string;
}

export async function getCommitGraph(
  owner: string,
  repo: string,
  branch: string,
  maxPages: number,
  token?: string,
) {
  const api = createOctokit(token);
  const sha = branch || (await getDefaultBranch(owner, repo, token));

  const pages = Array.from({ length: maxPages }, (_, i) => i + 1);

  const results = await Promise.all(
    pages.map((page) =>
      api.rest.repos.listCommits({
        owner,
        repo,
        sha,
        page,
        per_page: 100,
      }).catch(() => ({ data: [] })),
    ),
  );

  const allCommits: GraphCommit[] = [];
  const seen = new Set<string>();

  for (const { data } of results) {
    if (!Array.isArray(data)) continue;
    for (const c of data) {
      if (seen.has(c.sha)) continue;
      seen.add(c.sha);
      allCommits.push({
        sha: c.sha,
        message: c.commit.message,
        author: {
          name: c.commit.author?.name ?? "",
          email: c.commit.author?.email ?? "",
          date: c.commit.author?.date ?? "",
        },
        committer: {
          name: c.commit.committer?.name ?? "",
          email: c.commit.committer?.email ?? "",
          date: c.commit.committer?.date ?? "",
          avatar_url: c.author?.avatar_url ?? undefined,
          login: c.author?.login ?? undefined,
        },
        parents: c.parents.map((p) => p.sha),
        html_url: c.html_url,
      });
    }
  }

  return allCommits;
}
