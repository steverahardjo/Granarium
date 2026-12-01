import { useState, useEffect, useCallback, useRef } from "react";
import { cachedFetch, type CacheCategory } from "./cachedFetch";
import { fetchBus } from "./fetchBus";
import { ApiError, classifyError, isConnectionError, type ApiErrorKind } from "./apiError";

interface ApiResponse<T> {
  data: T | null;
  /** Raw error text (or a friendly message from `cachedFetch`). */
  error: string | null;
  /** Classified failure reason — use it to pick the right error UI. */
  errorKind: ApiErrorKind | null;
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
  const [errorKind, setErrorKind] = useState<ApiErrorKind | null>(null);
  const [statusCode, setStatusCode] = useState<number | null>(null);
  const [loading, setLoading] = useState(false);
  const [fromCache, setFromCache] = useState(false);
  const [stale, setStale] = useState(false);
  const [cachedAt, setCachedAt] = useState<number | null>(null);
  const [trigger, setTrigger] = useState(0);
  const abortRef = useRef<AbortController | null>(null);
  const mountedRef = useRef(true);
  const bypassRef = useRef(false);
  const failedRef = useRef(false);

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
    setErrorKind(null);
    setStatusCode(null);
    setFromCache(false);
    setStale(false);
    setCachedAt(null);

    const fail = (kind: ApiErrorKind, message: string, status: number | null) => {
      failedRef.current = true;
      setError(message);
      setErrorKind(kind);
      setStatusCode(status);
      setLoading(false);
    };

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
          failedRef.current = false;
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
              throw new ApiError(`HTTP ${res.status}`, { status: res.status });
            }
            const json = await res.json();
            if (cancelled || !mountedRef.current) return;
            failedRef.current = false;
            setData(json);
            setCachedAt(Date.now());
          } finally {
            fetchBus.done();
          }
        }
        setLoading(false);
      } catch (err: any) {
        if (cancelled || err?.name === "AbortError" || !mountedRef.current) return;
        const kind = classifyError(err, err?.status ?? null);
        const message =
          kind === "offline"
            ? "This device is offline"
            : (err?.message ?? "Request failed");
        fail(kind, message, typeof err?.status === "number" ? err.status : null);
      }
    };

    doFetch();

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [url, trigger]);

  // Connection errors recover on their own: retry as soon as we are back online.
  useEffect(() => {
    const onOnline = () => {
      if (!url || !failedRef.current) return;
      if (!isConnectionError(errorKind)) return;
      bypassRef.current = true;
      setTrigger((t) => t + 1);
    };
    window.addEventListener("online", onOnline);
    return () => window.removeEventListener("online", onOnline);
  }, [url, errorKind]);

  return { data, error, errorKind, statusCode, loading, refetch, fromCache, stale, cachedAt };
}
