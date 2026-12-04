import { useCallback, useRef, useState } from 'react';
import { isAbortError, normalizeAxiosError, type ApiClientError } from '../services/apiError.js';
import { useAbortController } from './useAbortController.js';

export interface AsyncRequestState<T> {
  data: T | null;
  error: ApiClientError | null;
  isLoading: boolean;
}

export function useAsyncRequest<T>(initialData: T | null = null) {
  const [state, setState] = useState<AsyncRequestState<T>>({
    data: initialData,
    error: null,
    isLoading: false,
  });

  const generationRef = useRef(0);
  const { nextSignal, abort } = useAbortController();

  const execute = useCallback(
    async (
      runner: (signal: AbortSignal) => Promise<T>,
      options?: { preserveDataOnLoad?: boolean },
    ): Promise<T | null> => {
      const generation = ++generationRef.current;
      const signal = nextSignal();

      setState((prev) => ({
        data: options?.preserveDataOnLoad ? prev.data : null,
        error: null,
        isLoading: true,
      }));

      try {
        const result = await runner(signal);
        if (generation !== generationRef.current || signal.aborted) {
          return null;
        }
        setState({ data: result, error: null, isLoading: false });
        return result;
      } catch (err) {
        if (generation !== generationRef.current || isAbortError(err)) {
          return null;
        }
        const normalized = normalizeAxiosError(err);
        setState((prev) => ({
          data: options?.preserveDataOnLoad ? prev.data : null,
          error: normalized,
          isLoading: false,
        }));
        return null;
      }
    },
    [nextSignal],
  );

  const reset = useCallback(() => {
    generationRef.current++;
    abort();
    setState({ data: initialData, error: null, isLoading: false });
  }, [abort, initialData]);

  return {
    ...state,
    execute,
    reset,
    abort,
  };
}
