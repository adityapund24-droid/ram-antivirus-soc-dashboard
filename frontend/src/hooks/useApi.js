/**
 * Custom hook for data fetching with loading, error, and refresh states.
 */
import { useState, useEffect, useCallback, useRef } from 'react';

export function useApi(fetchFn, deps = [], options = {}) {
  const { pollInterval = null, immediate = true } = options;
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(immediate);
  const [error, setError] = useState(null);
  const mountedRef = useRef(true);
  const pollRef = useRef(null);

  const execute = useCallback(async () => {
    if (!mountedRef.current) return;
    setLoading(true);
    setError(null);
    try {
      const result = await fetchFn();
      if (mountedRef.current) {
        setData(result);
        setError(null);
      }
    } catch (err) {
      if (mountedRef.current) {
        setError(err.message || 'An error occurred');
      }
    } finally {
      if (mountedRef.current) setLoading(false);
    }
  }, [fetchFn]);

  const refresh = useCallback(() => execute(), [execute]);

  useEffect(() => {
    mountedRef.current = true;
    if (immediate) execute();

    if (pollInterval) {
      pollRef.current = setInterval(execute, pollInterval);
    }

    return () => {
      mountedRef.current = false;
      if (pollRef.current) clearInterval(pollRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, pollInterval]);

  return { data, loading, error, refresh };
}
