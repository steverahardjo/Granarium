import { useCallback, useEffect, useState } from "react";
import { listCachedRepos, type CachedRepo } from "../repoIndex";

/**
 * Repos this browser has already opened, read from the IndexedDB cache.
 *
 * `repos` is `null` while the first read is in flight so callers can tell
 * "still loading" apart from "nothing cached yet".
 */
export function useCachedRepos(): {
  repos: CachedRepo[] | null;
  reload: () => void;
} {
  const [repos, setRepos] = useState<CachedRepo[] | null>(null);
  const [nonce, setNonce] = useState(0);

  const reload = useCallback(() => setNonce((n) => n + 1), []);

  useEffect(() => {
    let cancelled = false;
    listCachedRepos().then((list) => {
      if (!cancelled) setRepos(list);
    });
    return () => {
      cancelled = true;
    };
  }, [nonce]);

  return { repos, reload };
}
