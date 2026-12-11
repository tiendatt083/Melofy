import type { RecommendedTrackItemDto } from '@melofy/shared';
import { useCallback, useEffect, useState } from 'react';
import {
  isAbortError,
  normalizeAxiosError,
  type ApiClientError,
} from '../../../shared/services/index.js';

/** Must be stable (module-level), since only `key` changes trigger a reload. */
export type RecommendationLoader = (
  key: string,
  signal: AbortSignal,
) => Promise<RecommendedTrackItemDto[]>;

export interface UseRecommendationsResult {
  items: RecommendedTrackItemDto[];
  error: ApiClientError | null;
  isLoading: boolean;
  reload: () => void;
}

/**
 * Loads a recommendation list whenever `key` changes. A `null` key means "nothing to load"
 * (Guest, nothing playing). A 401 resolves to an empty list so the section hides silently.
 */
export function useRecommendations(
  key: string | null,
  load: RecommendationLoader,
): UseRecommendationsResult {
  const [items, setItems] = useState<RecommendedTrackItemDto[]>([]);
  const [error, setError] = useState<ApiClientError | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [reloadTick, setReloadTick] = useState(0);
  const reload = useCallback(() => setReloadTick((tick) => tick + 1), []);

  useEffect(() => {
    if (key === null) {
      setItems([]);
      setError(null);
      setIsLoading(false);
      return;
    }
    const controller = new AbortController();
    setIsLoading(true);
    setError(null);

    load(key, controller.signal)
      .then((data) => {
        if (controller.signal.aborted) return;
        setItems(data);
        setIsLoading(false);
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted || isAbortError(err)) return;
        const normalized = normalizeAxiosError(err);
        setItems([]);
        setError(normalized.status === 401 ? null : normalized);
        setIsLoading(false);
      });

    return () => controller.abort();
  }, [key, load, reloadTick]);

  return { items, error, isLoading, reload };
}
