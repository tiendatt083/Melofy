import type { LikedTrackEntryDto, PaginationMeta } from '@melofy/shared';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  isAbortError,
  normalizeAxiosError,
  type ApiClientError,
} from '../../../shared/services/index.js';
import { DEFAULT_LIKED_PAGE_LIMIT, fetchLikedSongsPage } from '../services/likedApi.js';

export interface UseLikedSongsListResult {
  entries: LikedTrackEntryDto[];
  pagination: PaginationMeta | null;
  error: ApiClientError | null;
  loadMoreError: ApiClientError | null;
  isLoading: boolean;
  isLoadingMore: boolean;
  reload: () => void;
  loadMore: () => Promise<void>;
  removeEntryByTrackId: (trackId: string) => void;
}

function mergeUniqueEntries(
  existing: readonly LikedTrackEntryDto[],
  incoming: readonly LikedTrackEntryDto[],
): LikedTrackEntryDto[] {
  const seen = new Set(existing.map((item) => item.track.id));
  const next = [...existing];
  for (const entry of incoming) {
    if (!seen.has(entry.track.id)) {
      seen.add(entry.track.id);
      next.push(entry);
    }
  }
  return next;
}

export function useLikedSongsList(
  pageSize: number = DEFAULT_LIKED_PAGE_LIMIT,
): UseLikedSongsListResult {
  const [entries, setEntries] = useState<LikedTrackEntryDto[]>([]);
  const [pagination, setPagination] = useState<PaginationMeta | null>(null);
  const [error, setError] = useState<ApiClientError | null>(null);
  const [loadMoreError, setLoadMoreError] = useState<ApiClientError | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [reloadTick, setReloadTick] = useState(0);

  const generationRef = useRef(0);
  const loadMoreControllerRef = useRef<AbortController | null>(null);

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
        const result = await fetchLikedSongsPage({ limit: pageSize, offset: 0 }, controller.signal);
        if (generation !== generationRef.current || controller.signal.aborted) {
          return;
        }
        setEntries(result.items);
        setPagination(result.pagination);
        setError(null);
        setIsLoading(false);
      } catch (err) {
        if (generation !== generationRef.current || isAbortError(err)) {
          return;
        }
        setError(normalizeAxiosError(err));
        setEntries([]);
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
      const nextPage = await fetchLikedSongsPage(
        { limit: pageSize, offset: nextOffset },
        controller.signal,
      );
      if (capturedGeneration !== generationRef.current || controller.signal.aborted) {
        return;
      }
      setEntries((prev) => mergeUniqueEntries(prev, nextPage.items));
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

  const removeEntryByTrackId = useCallback((trackId: string) => {
    setEntries((prev) => prev.filter((item) => item.track.id !== trackId));
  }, []);

  return {
    entries,
    pagination,
    error,
    loadMoreError,
    isLoading,
    isLoadingMore,
    reload,
    loadMore,
    removeEntryByTrackId,
  };
}
