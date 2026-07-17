import { useState, useEffect, useCallback, useRef } from "react";

interface ApiResponse<T> {
  data: T | null;
  error: string | null;
  statusCode: number | null;
  loading: boolean;
  refetch: () => void;
}

export function useApi<T>(url: string | null): ApiResponse<T> {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [statusCode, setStatusCode] = useState<number | null>(null);
  const [loading, setLoading] = useState(false);
  const [trigger, setTrigger] = useState(0);
  const abortRef = useRef<AbortController | null>(null);

  const refetch = useCallback(() => setTrigger((t) => t + 1), []);

  useEffect(() => {
    if (!url) return;
    const controller = new AbortController();
    abortRef.current?.abort();
    abortRef.current = controller;

    setLoading(true);
    setError(null);
    setStatusCode(null);

    fetch(url, { signal: controller.signal })
      .then((res) => {
        if (!res.ok) {
          setStatusCode(res.status);
          throw new Error(`HTTP ${res.status}`);
        }
        setStatusCode(res.status);
        return res.json();
      })
      .then((json) => {
        if (!controller.signal.aborted) {
          setData(json);
          setLoading(false);
        }
      })
      .catch((err) => {
        if (!controller.signal.aborted && err.name !== "AbortError") {
          setError(err.message);
          setLoading(false);
        }
      });

    return () => {
      controller.abort();
    };
  }, [url, trigger]);

  return { data, error, statusCode, loading, refetch };
}
