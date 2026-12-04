import { useEffect, useRef, useState } from 'react';

type LoadState<T> = {
  data: T;
  loading: boolean;
  error: string | null;
  reload: () => void;
};

/**
 * Runs an async loader with stale-response cancellation and optional error callback.
 * Pass deps that should retrigger load (e.g. refreshToken, filters).
 */
export function useIpcLoad<T>(
  loader: (signal: { cancelled: boolean }) => Promise<T>,
  deps: unknown[],
  options?: {
    initial: T;
    onError?: (message: string) => void;
    enabled?: boolean;
  },
): LoadState<T> {
  const initial = options?.initial as T;
  const enabled = options?.enabled !== false;
  const [data, setData] = useState<T>(initial);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [tick, setTick] = useState(0);
  const loaderRef = useRef(loader);
  loaderRef.current = loader;

  useEffect(() => {
    if (!enabled) return undefined;
    let cancelled = false;
    const signal = { get cancelled() { return cancelled; } };
    setLoading(true);
    setError(null);
    void (async () => {
      try {
        const next = await loaderRef.current(signal);
        if (cancelled || signal.cancelled) return;
        setData(next);
      } catch (e: any) {
        if (cancelled || signal.cancelled) return;
        const message = e?.message || String(e || 'Error');
        setError(message);
        options?.onError?.(message);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, tick, ...deps]);

  return {
    data,
    loading,
    error,
    reload: () => setTick((n) => n + 1),
  };
}
