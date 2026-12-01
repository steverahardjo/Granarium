import { createOctokit } from "./server";

/**
 * `GET /repos/{owner}/{repo}/pulls` returns the full pull-request object, but
 * Octokit types it as `pull-request-simple`, which omits these counters. They
 * are present in every real response — see the mapped defaults below.
 */
interface PullListExtras {
  merged?: boolean | null;
  mergeable?: boolean | null;
  comments?: number;
  review_comments?: number;
  commits?: number;
  additions?: number;
  deletions?: number;
  changed_files?: number;
}

type PullListEntry = Awaited<
  ReturnType<ReturnType<typeof createOctokit>["rest"]["pulls"]["list"]>
>["data"][number] &
  PullListExtras;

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

  // GitHub's list endpoint returns the full pull-request object (additions,
  // deletions, changed_files, merged, …) but the OpenAPI schema Octokit codes
  // against describes it as `pull-request-simple`, which omits them.
  const pulls = data.map((pr: PullListEntry) => ({
    number: pr.number,
    title: pr.title,
    state: pr.state,
    locked: pr.locked,
    draft: pr.draft ?? false,
    merged: pr.merged ?? false,
    mergeable: pr.mergeable ?? null,
    comments: pr.comments ?? 0,
    review_comments: pr.review_comments ?? 0,
    commits: pr.commits ?? 0,
    additions: pr.additions ?? 0,
    deletions: pr.deletions ?? 0,
    changed_files: pr.changed_files ?? 0,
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

/**
 * Files per page — GitHub's maximum, so the page cap below still covers the
 * whole 3000-file ceiling: 100 per page × 30 pages.
 */
export const PULL_FILES_PER_PAGE = 100;

/**
 * GitHub returns at most 3000 files for a pull request. Past that the API
 * silently stops paginating, so we stop asking instead of burning requests on
 * pages that can never exist.
 */
export const PULL_FILES_MAX_PAGES = 30;

export interface PullFileEntry {
  filename: string;
  status: string;
  additions: number;
  deletions: number;
  changes: number;
  patch: string | null;
  previous_filename: string | null;
  raw_url: string;
  blob_url: string;
}

export interface PullFilesPage {
  files: PullFileEntry[];
  page: number;
  perPage: number;
  /** More pages exist and we are allowed to ask for them. */
  hasMore: boolean;
  nextPage: number | null;
  /** The PR has more files than the API is willing to return. */
  capped: boolean;
}

function toPullFile(f: {
  filename: string;
  status: string;
  additions: number;
  deletions: number;
  changes: number;
  patch?: string;
  previous_filename?: string;
  raw_url: string;
  blob_url: string;
}): PullFileEntry {
  return {
    filename: f.filename,
    status: f.status,
    additions: f.additions,
    deletions: f.deletions,
    changes: f.changes,
    patch: f.patch ?? null,
    previous_filename: f.previous_filename ?? null,
    raw_url: f.raw_url,
    blob_url: f.blob_url,
  };
}

/**
 * One page of a pull request's changed files.
 *
 * Callers should request page 1 first and only ask for the next page when the
 * response says `hasMore` — most pull requests fit in a single request, and
 * prefetching a fixed number of pages wastes API quota (60 req/h
 * unauthenticated) on pages that do not exist.
 */
export async function getPullFilesPage(
  owner: string,
  repo: string,
  pullNumber: number,
  page: number = 1,
  token?: string,
): Promise<PullFilesPage> {
  const api = createOctokit(token);
  const requested = Number.isFinite(page) ? Math.trunc(page) : 1;
  const safePage = Math.min(Math.max(requested, 1), PULL_FILES_MAX_PAGES);

  const { data, headers } = await api.rest.pulls.listFiles({
    owner,
    repo,
    pull_number: pullNumber,
    per_page: PULL_FILES_PER_PAGE,
    page: safePage,
  });

  const linkHeader = headers.link ?? "";
  const apiHasNext = linkHeader.includes('rel="next"');
  const reachedCap = safePage >= PULL_FILES_MAX_PAGES;
  const hasMore = apiHasNext && !reachedCap;

  return {
    files: data.map(toPullFile),
    page: safePage,
    perPage: PULL_FILES_PER_PAGE,
    hasMore,
    nextPage: hasMore ? safePage + 1 : null,
    capped: apiHasNext && reachedCap,
  };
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
