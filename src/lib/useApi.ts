import { useState, useEffect, useCallback, useRef } from "react";
import { cachedFetch, type CacheCategory } from "./cachedFetch";
import { fetchBus } from "./fetchBus";

interface ApiResponse<T> {
  data: T | null;
  error: string | null;
  statusCode: number | null;
  loading: boolean;
  refetch: () => void;
  /** True when the payload came from the IndexedDB cache. */
  fromCache: boolean;
  /** True when cached data was past its TTL and is being revalidated. */
  stale: boolean;
  /** When the cached payload was written (ms since epoch). */
  cachedAt: number | null;
}

interface UseApiOptions {
  cache?: CacheCategory;
}

export function useApi<T>(url: string | null, opts: UseApiOptions = {}): ApiResponse<T> {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [statusCode, setStatusCode] = useState<number | null>(null);
  const [loading, setLoading] = useState(false);
  const [fromCache, setFromCache] = useState(false);
  const [stale, setStale] = useState(false);
  const [cachedAt, setCachedAt] = useState<number | null>(null);
  const [trigger, setTrigger] = useState(0);
  const abortRef = useRef<AbortController | null>(null);
  const mountedRef = useRef(true);
  const bypassRef = useRef(false);

  const refetch = useCallback(() => {
    bypassRef.current = true;
    setTrigger((t) => t + 1);
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    return () => { mountedRef.current = false; };
  }, []);

  useEffect(() => {
    if (!url) return;

    let cancelled = false;
    const controller = new AbortController();
    abortRef.current?.abort();
    abortRef.current = controller;

    // Consume the "force refresh" flag so only this run bypasses the cache.
    const bypass = opts.cache ? bypassRef.current : false;
    bypassRef.current = false;

    setLoading(true);
    setError(null);
    setStatusCode(null);
    setFromCache(false);
    setStale(false);
    setCachedAt(null);

    const doFetch = async () => {
      try {
        if (opts.cache) {
          const res = await cachedFetch<T>(
            url,
            opts.cache,
            { signal: controller.signal },
            bypass,
          );
          if (cancelled || !mountedRef.current) return;
          setData(res.data);
          setFromCache(res.fromCache);
          setStale(Boolean(res.stale));
          setCachedAt(res.cachedAt ?? null);
          setStatusCode(200);
        } else {
          fetchBus.start();
          try {
            const res = await fetch(url, { signal: controller.signal });
            if (!res.ok) {
              setStatusCode(res.status);
              throw new Error(`HTTP ${res.status}`);
            }
            setStatusCode(res.status);
            const json = await res.json();
            if (cancelled || !mountedRef.current) return;
            setData(json);
            setCachedAt(Date.now());
          } finally {
            fetchBus.done();
          }
        }
        setLoading(false);
      } catch (err: any) {
        if (!cancelled && err.name !== "AbortError") {
          setError(err.message);
          setLoading(false);
        }
      }
    };

    doFetch();

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [url, trigger]);

  return { data, error, statusCode, loading, refetch, fromCache, stale, cachedAt };
}
