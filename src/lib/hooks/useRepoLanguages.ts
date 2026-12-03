import { useEffect, useState } from "react";
import { cachedFetch } from "../cachedFetch";
import type { RepoEntry } from "../repoEntry";

/**
 * How long a row must stay active before the dashboard spends a request on its
 * language breakdown — a pointer sweeping the list must not fan out.
 */
const HOVER_DELAY_MS = 250;

/**
 * Session memo keyed by `owner/repo`. A repo's breakdown is fetched at most
 * once per page load, and a request that finishes after the pointer moved on
 * still lands here, so coming back to the row paints instantly.
 */
const fetched = new Map<string, Record<string, number>>();

const memoKey = (owner: string, repo: string) => `${owner}/${repo}`.toLowerCase();

export interface RepoLanguages {
  /** Byte counts per language, or `null` while they are still unknown. */
  languages: Record<string, number> | null;
  /** True while this entry's breakdown is on its way. */
  loading: boolean;
}

/**
 * The language breakdown for the row the inspector is showing.
 *
 * Rows that came from the repo index already carry `languages` in their cached
 * payload, so those cost nothing. The rest — "your repositories" rows that were
 * never opened — are fetched through `cachedFetch`, which means one request per
 * repo at most, persisted to IndexedDB and guarded by the quota checks. Any
 * failure leaves `languages` null: the section stays hidden rather than
 * becoming an error state inside a preview card.
 */
export function useRepoLanguages(entry: RepoEntry | null): RepoLanguages {
  const owner = entry?.owner ?? null;
  const repo = entry?.repo ?? null;
  const bundled = entry?.languages ?? null;
  const key = owner && repo ? memoKey(owner, repo) : null;

  const [languages, setLanguages] = useState<Record<string, number> | null>(
    () => bundled ?? (key ? (fetched.get(key) ?? null) : null),
  );
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (bundled) {
      setLanguages(bundled);
      setLoading(false);
      return;
    }
    if (!key || !owner || !repo) {
      setLanguages(null);
      setLoading(false);
      return;
    }

    const memoed = fetched.get(key);
    if (memoed) {
      setLanguages(memoed);
      setLoading(false);
      return;
    }

    setLanguages(null);
    setLoading(true);
    let cancelled = false;

    const timer = setTimeout(() => {
      void (async () => {
        try {
          const res = await cachedFetch<Record<string, number>>(
            `/api/github/${owner}/${repo}/languages`,
            "repo_meta",
          );
          fetched.set(key, res.data);
          if (!cancelled) setLanguages(res.data);
        } catch {
          // Quota exhausted, offline, or a repo the token cannot see: the
          // section simply stays absent.
        } finally {
          if (!cancelled) setLoading(false);
        }
      })();
    }, HOVER_DELAY_MS);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [bundled, key, owner, repo]);

  return { languages, loading };
}
