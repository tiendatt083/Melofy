import type { PaginationMeta, PlaybackHistoryItemDto } from '@melofy/shared';
import { useCallback, useEffect, useRef, useState } from 'react';
import { notify } from '../../../shared/components/index.js';
import {
  isAbortError,
  normalizeAxiosError,
  type ApiClientError,
} from '../../../shared/services/index.js';
import {
  DEFAULT_HISTORY_PAGE_LIMIT,
  clearPlaybackHistory,
  fetchHistoryPage,
} from '../services/historyListApi.js';

export interface UseRecentlyPlayedResult {
  items: PlaybackHistoryItemDto[];
  pagination: PaginationMeta | null;
  error: ApiClientError | null;
  loadMoreError: ApiClientError | null;
  isLoading: boolean;
  isLoadingMore: boolean;
  isClearing: boolean;
  reload: () => void;
  loadMore: () => Promise<void>;
  clearAll: () => Promise<boolean>;
}

function mergeUniqueHistory(
  existing: readonly PlaybackHistoryItemDto[],
  incoming: readonly PlaybackHistoryItemDto[],
): PlaybackHistoryItemDto[] {
  const seen = new Set(existing.map((item) => item.id));
  const next = [...existing];
  for (const entry of incoming) {
    if (!seen.has(entry.id)) {
      seen.add(entry.id);
      next.push(entry);
    }
  }
  return next;
}

export function useRecentlyPlayed(
  pageSize: number = DEFAULT_HISTORY_PAGE_LIMIT,
): UseRecentlyPlayedResult {
  const [items, setItems] = useState<PlaybackHistoryItemDto[]>([]);
  const [pagination, setPagination] = useState<PaginationMeta | null>(null);
  const [error, setError] = useState<ApiClientError | null>(null);
  const [loadMoreError, setLoadMoreError] = useState<ApiClientError | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [isClearing, setIsClearing] = useState(false);
  const [reloadTick, setReloadTick] = useState(0);

  const generationRef = useRef(0);
  const loadMoreControllerRef = useRef<AbortController | null>(null);
  const clearControllerRef = useRef<AbortController | null>(null);

  const reload = useCallback(() => {
    setReloadTick((prev) => prev + 1);
  }, []);

  useEffect(() => {
    const generation = ++generationRef.current;

    if (loadMoreControllerRef.current) {
      loadMoreControllerRef.current.abort();
      loadMoreControllerRef.current = null;
    }

    const controller = new AbortController();
    setIsLoading(true);
    setError(null);
    setLoadMoreError(null);
    setIsLoadingMore(false);

    const run = async () => {
      try {
        const result = await fetchHistoryPage({ limit: pageSize, offset: 0 }, controller.signal);
        if (generation !== generationRef.current || controller.signal.aborted) {
          return;
        }
        setItems(result.items);
        setPagination(result.pagination);
        setError(null);
        setIsLoading(false);
      } catch (err) {
        if (generation !== generationRef.current || isAbortError(err)) {
          return;
        }
        setError(normalizeAxiosError(err));
        setItems([]);
        setPagination(null);
        setIsLoading(false);
      }
    };

    void run();

    return () => {
      controller.abort();
      if (loadMoreControllerRef.current) {
        loadMoreControllerRef.current.abort();
        loadMoreControllerRef.current = null;
      }
    };
  }, [pageSize, reloadTick]);

  useEffect(() => {
    return () => {
      clearControllerRef.current?.abort();
      clearControllerRef.current = null;
    };
  }, []);

  const loadMore = useCallback(async () => {
    if (!pagination?.hasMore || isLoading || isLoadingMore) {
      return;
    }

    if (loadMoreControllerRef.current) {
      loadMoreControllerRef.current.abort();
    }
    const controller = new AbortController();
    loadMoreControllerRef.current = controller;

    const capturedGeneration = generationRef.current;
    const nextOffset = pagination.offset + pagination.limit;

    setIsLoadingMore(true);
    setLoadMoreError(null);

    try {
      const nextPage = await fetchHistoryPage(
        { limit: pageSize, offset: nextOffset },
        controller.signal,
      );
      if (capturedGeneration !== generationRef.current || controller.signal.aborted) {
        return;
      }
      setItems((prev) => mergeUniqueHistory(prev, nextPage.items));
      setPagination(nextPage.pagination);
      setIsLoadingMore(false);
    } catch (err) {
      if (capturedGeneration !== generationRef.current || isAbortError(err)) {
        return;
      }
      setLoadMoreError(normalizeAxiosError(err));
      setIsLoadingMore(false);
    }
  }, [isLoading, isLoadingMore, pageSize, pagination]);

  const clearAll = useCallback(async (): Promise<boolean> => {
    if (isClearing) {
      return false;
    }

    clearControllerRef.current?.abort();
    const controller = new AbortController();
    clearControllerRef.current = controller;

    setIsClearing(true);
    try {
      await clearPlaybackHistory(controller.signal);
      if (controller.signal.aborted) {
        return false;
      }
      setItems([]);
      setPagination({ limit: pageSize, offset: 0, hasMore: false });
      setLoadMoreError(null);
      setIsClearing(false);
      notify.success('Playback history cleared.');
      return true;
    } catch (err) {
      if (isAbortError(err) || controller.signal.aborted) {
        return false;
      }
      const apiError = normalizeAxiosError(err);
      setIsClearing(false);
      notify.error(`Unable to clear history: ${apiError.message}`);
      return false;
    }
  }, [isClearing, pageSize]);

  return {
    items,
    pagination,
    error,
    loadMoreError,
    isLoading,
    isLoadingMore,
    isClearing,
    reload,
    loadMore,
    clearAll,
  };
}
