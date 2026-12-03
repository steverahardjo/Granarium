import type { CachedRepo } from "./repoIndex";

/**
 * One repository as the home dashboard can describe it without a request.
 *
 * Two sources feed the repo list — the IndexedDB repo index ("recently opened")
 * and `/api/user/repos` ("your repositories") — and they know different fields.
 * Everything here is optional-but-typed so the detail panel can render whatever
 * the row actually has instead of inventing values.
 */
export interface RepoEntry {
  /** Lowercased `owner/repo`; the stable identity for selection. */
  key: string;
  owner: string;
  repo: string;
  fullName: string;
  description: string | null;
  language: string | null;
  /**
   * Byte counts per language, when the row already has them — the repo index
   * carries them because it was built from a full metadata payload. `null`
   * means "not known yet", which is what the API repo list ships with.
   */
  languages: Record<string, number> | null;
  stars: number | null;
  forks: number | null;
  isPrivate: boolean;
  /** GitHub's `updated_at`, when the API repo list supplied it. */
  updatedAt: string | null;
  /** IndexedDB write time (epoch ms), when the entry came out of the cache index. */
  cachedAt: number | null;
  /** The cached payload has passed its TTL and will refetch on open. */
  stale: boolean;
  source: "cached" | "yours";
  htmlUrl: string;
}

const githubUrl = (owner: string, repo: string) => `https://github.com/${owner}/${repo}`;

export function repoEntryFromCached(entry: CachedRepo): RepoEntry {
  return {
    key: entry.fullName.toLowerCase(),
    owner: entry.owner,
    repo: entry.repo,
    fullName: entry.fullName,
    description: entry.description,
    language: entry.language,
    languages: entry.languages,
    stars: entry.stars,
    forks: null,
    isPrivate: entry.isPrivate,
    updatedAt: null,
    cachedAt: entry.cachedAt || null,
    stale: entry.stale,
    source: "cached",
    htmlUrl: githubUrl(entry.owner, entry.repo),
  };
}

/** Structural subset of a `/api/user/repos` row; the page owns the full type. */
export interface UserRepoLike {
  full_name: string;
  description: string | null;
  language: string | null;
  stargazers_count: number;
  forks_count?: number;
  private: boolean;
  updated_at?: string;
  html_url?: string;
}

export function repoEntryFromUserRepo(entry: UserRepoLike): RepoEntry | null {
  const [owner, repo] = entry.full_name.split("/");
  if (!owner || !repo) return null;

  return {
    key: `${owner}/${repo}`.toLowerCase(),
    owner,
    repo,
    fullName: `${owner}/${repo}`,
    description: entry.description,
    language: entry.language,
    // `/api/user/repos` has no byte breakdown — the inspector fetches it on demand.
    languages: null,
    stars: typeof entry.stargazers_count === "number" ? entry.stargazers_count : null,
    forks: typeof entry.forks_count === "number" ? entry.forks_count : null,
    isPrivate: entry.private === true,
    updatedAt: entry.updated_at ?? null,
    cachedAt: null,
    stale: false,
    source: "yours",
    htmlUrl: entry.html_url ?? githubUrl(owner, repo),
  };
}
