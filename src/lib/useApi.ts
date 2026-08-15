import { useState, useEffect, useCallback, useRef } from "react";
import { cachedFetch, type CacheCategory } from "./cachedFetch";
import { fetchBus } from "./fetchBus";

interface ApiResponse<T> {
  data: T | null;
  error: string | null;
  statusCode: number | null;
  loading: boolean;
  refetch: () => void;
}

interface UseApiOptions {
  cache?: CacheCategory;
}

export function useApi<T>(url: string | null, opts: UseApiOptions = {}): ApiResponse<T> {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [statusCode, setStatusCode] = useState<number | null>(null);
  const [loading, setLoading] = useState(false);
  const [trigger, setTrigger] = useState(0);
  const abortRef = useRef<AbortController | null>(null);
  const mountedRef = useRef(true);

  const refetch = useCallback(() => setTrigger((t) => t + 1), []);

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

    setLoading(true);
    setError(null);
    setStatusCode(null);

    const doFetch = async () => {
      try {
        if (opts.cache) {
          const bypass = trigger > 0;
          const res = await cachedFetch<T>(
            url,
            opts.cache,
            { signal: controller.signal },
            bypass,
          );
          if (cancelled || !mountedRef.current) return;
          setData(res.data);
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

  return { data, error, statusCode, loading, refetch };
}
