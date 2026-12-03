import { cacheListRecords } from "./cache";

/**
 * A repository this browser has already opened, projected out of the
 * `granarium-cache` IndexedDB store. Deliberately a *derived read*: no new
 * cache category, no schema bump, no network call, and it keeps working after
 * the cached payload has expired.
 */
export interface CachedRepo {
  owner: string;
  repo: string;
  fullName: string;
  description: string | null;
  language: string | null;
  /** Byte counts per language, when the cached payload carried them. */
  languages: Record<string, number> | null;
  stars: number | null;
  isPrivate: boolean;
  cachedAt: number;
  stale: boolean;
}

/** `"/api/github/<owner>/<repo>"` — repo metadata only, never sub-resources. */
const REPO_META_KEY = /^\/api\/github\/([^/]+)\/([^/]+)$/;

const MAX_REPOS = 50;

interface RepoMetaPayload {
  full_name?: string;
  description?: string | null;
  language?: string | null;
  /** `GET /repos/:owner/:repo/languages` shape, merged into the meta payload. */
  languages?: Record<string, number>;
  stargazers_count?: number;
  private?: boolean;
}

/** A cached payload can be older than the field it carries — type, don't trust. */
function asLanguageMap(value: unknown): Record<string, number> | null {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return null;
  const clean: Record<string, number> = {};
  for (const [name, bytes] of Object.entries(value as Record<string, unknown>)) {
    if (typeof bytes === "number" && Number.isFinite(bytes)) clean[name] = bytes;
  }
  return clean;
}

/**
 * Every repo the app has fetched metadata for, newest first.
 *
 * Reads the raw records (expired included) and dedupes by `owner/repo`, because
 * a repo refreshed over several sessions leaves exactly one record per key but
 * a case/origin change can still produce two.
 */
export async function listCachedRepos(): Promise<CachedRepo[]> {
  let records;
  try {
    records = await cacheListRecords();
  } catch {
    // IndexedDB unavailable (private mode, disabled storage): an empty shortcut
    // list is the correct fallback, not an error screen.
    return [];
  }

  const now = Date.now();
  const byFullName = new Map<string, CachedRepo>();

  for (const record of records) {
    const match = REPO_META_KEY.exec(record.key);
    if (!match) continue;

    const [, keyOwner, keyRepo] = match;
    if (!keyOwner || !keyRepo) continue;

    const meta = (record.data ?? {}) as RepoMetaPayload;
    const fullName = meta.full_name ?? `${keyOwner}/${keyRepo}`;
    const [owner, repo] = fullName.split("/");
    if (!owner || !repo) continue;

    const id = `${owner}/${repo}`.toLowerCase();
    const cachedAt = record.cachedAt ?? 0;
    const existing = byFullName.get(id);
    if (existing && existing.cachedAt >= cachedAt) continue;

    byFullName.set(id, {
      owner,
      repo,
      fullName: `${owner}/${repo}`,
      description: meta.description ?? null,
      language: meta.language ?? null,
      languages: asLanguageMap(meta.languages),
      stars: typeof meta.stargazers_count === "number" ? meta.stargazers_count : null,
      isPrivate: meta.private === true,
      cachedAt,
      stale: now > record.expiresAt,
    });
  }

  return [...byFullName.values()]
    .sort((a, b) => b.cachedAt - a.cachedAt)
    .slice(0, MAX_REPOS);
}
