import { useCallback, useEffect, useState } from "react";
import {
  readStoredRateLimit,
  refreshRateLimit,
  type RateLimitInfo,
} from "../rateLimit";

/**
 * Polls the server-side rate-limit snapshot (captured from GitHub response
 * headers). Falls back to the last value stored in IndexedDB on mount.
 */
export function useRateLimit(pollMs = 60_000) {
  const [info, setInfo] = useState<RateLimitInfo | null>(null);

  const refresh = useCallback(async () => {
    const rl = await refreshRateLimit();
    if (rl) setInfo(rl);
  }, []);

  useEffect(() => {
    let cancelled = false;

    readStoredRateLimit().then((stored) => {
      if (!cancelled && stored) setInfo(stored);
    });

    void refresh();
    const id = setInterval(() => void refresh(), pollMs);

    const onFocus = () => void refresh();
    window.addEventListener("focus", onFocus);

    return () => {
      cancelled = true;
      clearInterval(id);
      window.removeEventListener("focus", onFocus);
    };
  }, [refresh, pollMs]);

  return { info, refresh };
}
