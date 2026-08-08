import { createOctokit } from "./server";

export async function getPulls(
  owner: string,
  repo: string,
  state: string,
  page: number,
  perPage: number,
  token?: string,
) {
  const api = createOctokit(token);
  const { data, headers } = await api.rest.pulls.list({
    owner,
    repo,
    state: (state || "open") as "open" | "closed" | "all",
    page,
    per_page: perPage,
  });

  const linkHeader = headers.link ?? "";
  const hasNext = linkHeader.includes('rel="next"');

  const pulls = data.map((pr) => ({
    number: pr.number,
    title: pr.title,
    state: pr.state,
    locked: pr.locked,
    draft: pr.draft ?? false,
    merged: pr.merged ?? false,
    mergeable: pr.mergeable ?? null,
    comments: pr.comments,
    review_comments: pr.review_comments,
    commits: pr.commits,
    additions: pr.additions,
    deletions: pr.deletions,
    changed_files: pr.changed_files,
    created_at: pr.created_at,
    updated_at: pr.updated_at,
    closed_at: pr.closed_at ?? null,
    merged_at: pr.merged_at ?? null,
    user: pr.user
      ? { login: pr.user.login, avatar_url: pr.user.avatar_url }
      : null,
    head: { label: pr.head.label, ref: pr.head.ref, sha: pr.head.sha },
    base: { label: pr.base.label, ref: pr.base.ref, sha: pr.base.sha },
    labels: (pr.labels as Array<{ name: string; color: string }>).map((l) => ({
      name: l.name,
      color: l.color,
    })),
    assignees: (pr.assignees ?? []).map((a) => ({
      login: a!.login,
      avatar_url: a!.avatar_url,
    })),
    milestone: pr.milestone
      ? { title: pr.milestone.title, number: pr.milestone.number }
      : null,
    html_url: pr.html_url,
  }));

  return { pulls, hasNext, page };
}

export async function getSinglePull(
  owner: string,
  repo: string,
  pullNumber: number,
  token?: string,
) {
  const api = createOctokit(token);
  const { data } = await api.rest.pulls.get({
    owner,
    repo,
    pull_number: pullNumber,
  });

  return {
    number: data.number,
    title: data.title,
    body: data.body ?? "",
    state: data.state,
    locked: data.locked,
    draft: data.draft ?? false,
    merged: data.merged,
    mergeable: data.mergeable ?? null,
    mergeable_state: data.mergeable_state,
    comments: data.comments,
    review_comments: data.review_comments,
    commits: data.commits,
    additions: data.additions,
    deletions: data.deletions,
    changed_files: data.changed_files,
    created_at: data.created_at,
    updated_at: data.updated_at,
    closed_at: data.closed_at ?? null,
    merged_at: data.merged_at ?? null,
    user: data.user
      ? { login: data.user.login, avatar_url: data.user.avatar_url }
      : null,
    head: { label: data.head.label, ref: data.head.ref, sha: data.head.sha },
    base: { label: data.base.label, ref: data.base.ref, sha: data.base.sha },
    labels: (data.labels as Array<{ name: string; color: string }>).map((l) => ({
      name: l.name,
      color: l.color,
    })),
    assignees: (data.assignees ?? []).map((a) => ({
      login: a!.login,
      avatar_url: a!.avatar_url,
    })),
    milestone: data.milestone
      ? { title: data.milestone.title, number: data.milestone.number, due_on: data.milestone.due_on }
      : null,
    html_url: data.html_url,
  };
}

export async function getPullFiles(
  owner: string,
  repo: string,
  pullNumber: number,
  token?: string,
) {
  const api = createOctokit(token);
  const { data } = await api.rest.pulls.listFiles({
    owner,
    repo,
    pull_number: pullNumber,
    per_page: 100,
  });

  return data.map((f) => ({
    filename: f.filename,
    status: f.status,
    additions: f.additions,
    deletions: f.deletions,
    changes: f.changes,
    patch: f.patch ?? null,
    previous_filename: f.previous_filename ?? null,
    raw_url: f.raw_url,
    blob_url: f.blob_url,
  }));
}

export async function getAllPullFiles(
  owner: string,
  repo: string,
  pullNumber: number,
  token?: string,
) {
  const api = createOctokit(token);

  const pages = Array.from({ length: 10 }, (_, i) => i + 1);

  const results = await Promise.all(
    pages.map((page) =>
      api.rest.pulls.listFiles({
        owner,
        repo,
        pull_number: pullNumber,
        per_page: 100,
        page,
      }).then((r) => r.data).catch(() => []),
    ),
  );

  const all: ReturnType<typeof getPullFiles> = [];
  const seen = new Set<string>();

  for (const data of results) {
    if (data.length === 0) break;
    for (const f of data) {
      if (seen.has(f.filename)) continue;
      seen.add(f.filename);
      all.push({
        filename: f.filename,
        status: f.status,
        additions: f.additions,
        deletions: f.deletions,
        changes: f.changes,
        patch: f.patch ?? null,
        previous_filename: f.previous_filename ?? null,
        raw_url: f.raw_url,
        blob_url: f.blob_url,
      });
    }
  }

  return all;
}

export async function getPullCommits(
  owner: string,
  repo: string,
  pullNumber: number,
  page: number,
  perPage: number,
  token?: string,
) {
  const api = createOctokit(token);
  const { data, headers } = await api.rest.pulls.listCommits({
    owner,
    repo,
    pull_number: pullNumber,
    page,
    per_page: perPage,
  });

  const linkHeader = headers.link ?? "";
  const hasNext = linkHeader.includes('rel="next"');

  return { commits: data, hasNext, page };
}
