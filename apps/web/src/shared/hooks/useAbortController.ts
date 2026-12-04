import { useCallback, useEffect, useRef } from 'react';

export function useAbortController() {
  const controllerRef = useRef<AbortController | null>(null);

  const abort = useCallback(() => {
    if (controllerRef.current) {
      controllerRef.current.abort();
      controllerRef.current = null;
    }
  }, []);

  const nextSignal = useCallback((): AbortSignal => {
    abort();
    const next = new AbortController();
    controllerRef.current = next;
    return next.signal;
  }, [abort]);

  useEffect(() => {
    return () => {
      abort();
    };
  }, [abort]);

  return { nextSignal, abort };
}
