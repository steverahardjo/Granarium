import { createOctokit, getDefaultBranch } from "./server";

export async function getCommits(
  owner: string,
  repo: string,
  branch: string,
  page: number,
  perPage: number,
  token?: string,
  author?: string,
  since?: string,
  until?: string,
) {
  const api = createOctokit(token);
  try {
    const sha = branch || (await getDefaultBranch(owner, repo, token));
    const { data, headers } = await api.rest.repos.listCommits({
      owner,
      repo,
      sha,
      page,
      per_page: perPage,
      ...(author ? { author } : {}),
      ...(since ? { since } : {}),
      ...(until ? { until } : {}),
    });

    const linkHeader = headers.link ?? "";
    const hasNext = linkHeader.includes('rel="next"');

    const commits = data.map((c) => ({
      sha: c.sha,
      message: c.commit.message,
      author: {
        name: c.commit.author?.name,
        email: c.commit.author?.email,
        date: c.commit.author?.date,
      },
      committer: {
        name: c.commit.committer?.name,
        email: c.commit.committer?.email,
        date: c.commit.committer?.date,
        avatar_url: c.author?.avatar_url,
        login: c.author?.login,
      },
      stats: c.stats
        ? { additions: c.stats.additions, deletions: c.stats.deletions, total: c.stats.total }
        : null,
      html_url: c.html_url,
      parents: c.parents.map((p) => ({ sha: p.sha, html_url: p.html_url })),
    }));

    return { commits, hasNext, page };
  } catch {
    return { commits: [], hasNext: false, page };
  }
}

export async function searchCommits(
  owner: string,
  repo: string,
  query: string,
  page: number,
  perPage: number,
  token?: string,
) {
  const api = createOctokit(token);
  try {
    const q = `repo:${owner}/${repo} ${query}`;
    const { data } = await api.rest.search.commits({
      q,
      page,
      per_page: perPage,
    });

    const hasNext = data.items.length === perPage && data.total_count > page * perPage;

    const commits = data.items.map((c) => ({
      sha: c.sha,
      message: c.commit.message,
      author: {
        name: c.commit.author?.name,
        email: c.commit.author?.email,
        date: c.commit.author?.date,
      },
      committer: {
        name: c.commit.committer?.name,
        email: c.commit.committer?.email,
        date: c.commit.committer?.date,
        avatar_url: c.author?.avatar_url,
        login: c.author?.login,
      },
      stats: null,
      html_url: c.html_url,
      parents: c.parents.map((p) => ({ sha: p.sha, html_url: p.html_url })),
    }));

    return { commits, hasNext, page };
  } catch {
    return { commits: [], hasNext: false, page };
  }
}

export async function getSingleCommit(owner: string, repo: string, sha: string, token?: string) {
  const api = createOctokit(token);
  const { data } = await api.rest.repos.getCommit({ owner, repo, ref: sha });

  return {
    sha: data.sha,
    message: data.commit.message,
    author: {
      name: data.commit.author?.name,
      email: data.commit.author?.email,
      date: data.commit.author?.date,
    },
    committer: {
      name: data.commit.committer?.name,
      email: data.commit.committer?.email,
      date: data.commit.committer?.date,
      avatar_url: data.author?.avatar_url,
      login: data.author?.login,
    },
    stats: data.stats
      ? { additions: data.stats.additions, deletions: data.stats.deletions, total: data.stats.total }
      : null,
    files: (data.files ?? []).map((f) => ({
      filename: f.filename,
      status: f.status,
      additions: f.additions,
      deletions: f.deletions,
      changes: f.changes,
      patch: f.patch ?? null,
      raw_url: f.raw_url,
      blob_url: f.blob_url,
    })),
    parents: data.parents.map((p) => ({ sha: p.sha, html_url: p.html_url })),
    html_url: data.html_url,
  };
}

export async function getCommitDiff(owner: string, repo: string, sha: string, token?: string) {
  const api = createOctokit(token);
  const { data } = await api.rest.repos.getCommit({ owner, repo, ref: sha });

  return (data.files ?? []).map((f) => ({
    filename: f.filename,
    status: f.status as
      | "added"
      | "modified"
      | "removed"
      | "renamed"
      | "copied"
      | "changed"
      | "unchanged",
    additions: f.additions,
    deletions: f.deletions,
    changes: f.changes,
    patch: f.patch ?? null,
    previous_filename: f.previous_filename ?? null,
    raw_url: f.raw_url,
  }));
}
