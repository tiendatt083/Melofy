import type {
  PaginationMeta,
  TopArtistItemDto,
  TopItemType,
  TopTimeRange,
  TopTrackItemDto,
} from '@melofy/shared';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  isAbortError,
  normalizeAxiosError,
  type ApiClientError,
} from '../../../shared/services/index.js';
import {
  DEFAULT_TOP_CHARTS_LIMIT,
  fetchTopArtistsPage,
  fetchTopTracksPage,
} from '../services/topMusicApi.js';

export interface UseTopChartsResult {
  tracks: TopTrackItemDto[];
  artists: TopArtistItemDto[];
  pagination: PaginationMeta | null;
  error: ApiClientError | null;
  loadMoreError: ApiClientError | null;
  isLoading: boolean;
  isLoadingMore: boolean;
  reload: () => void;
  loadMore: () => Promise<void>;
}

function mergeByRank<T extends { rank: number }>(
  existing: readonly T[],
  incoming: readonly T[],
): T[] {
  const seen = new Set(existing.map((item) => item.rank));
  const next = [...existing];
  for (const entry of incoming) {
    if (!seen.has(entry.rank)) {
      seen.add(entry.rank);
      next.push(entry);
    }
  }
  return next;
}

export function useTopCharts(
  type: TopItemType,
  timeRange: TopTimeRange,
  pageSize: number = DEFAULT_TOP_CHARTS_LIMIT,
): UseTopChartsResult {
  const [tracks, setTracks] = useState<TopTrackItemDto[]>([]);
  const [artists, setArtists] = useState<TopArtistItemDto[]>([]);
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
        if (type === 'tracks') {
          const result = await fetchTopTracksPage(
            { timeRange, limit: pageSize, offset: 0 },
            controller.signal,
          );
          if (generation !== generationRef.current || controller.signal.aborted) {
            return;
          }
          setTracks(result.items);
          setArtists([]);
          setPagination(result.pagination);
        } else {
          const result = await fetchTopArtistsPage(
            { timeRange, limit: pageSize, offset: 0 },
            controller.signal,
          );
          if (generation !== generationRef.current || controller.signal.aborted) {
            return;
          }
          setArtists(result.items);
          setTracks([]);
          setPagination(result.pagination);
        }
        setError(null);
        setIsLoading(false);
      } catch (err) {
        if (generation !== generationRef.current || isAbortError(err)) {
          return;
        }
        setError(normalizeAxiosError(err));
        setTracks([]);
        setArtists([]);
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
  }, [pageSize, reloadTick, timeRange, type]);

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
      if (type === 'tracks') {
        const nextPage = await fetchTopTracksPage(
          { timeRange, limit: pageSize, offset: nextOffset },
          controller.signal,
        );
        if (capturedGeneration !== generationRef.current || controller.signal.aborted) {
          return;
        }
        setTracks((prev) => mergeByRank(prev, nextPage.items));
        setPagination(nextPage.pagination);
      } else {
        const nextPage = await fetchTopArtistsPage(
          { timeRange, limit: pageSize, offset: nextOffset },
          controller.signal,
        );
        if (capturedGeneration !== generationRef.current || controller.signal.aborted) {
          return;
        }
        setArtists((prev) => mergeByRank(prev, nextPage.items));
        setPagination(nextPage.pagination);
      }
      setIsLoadingMore(false);
    } catch (err) {
      if (capturedGeneration !== generationRef.current || isAbortError(err)) {
        return;
      }
      setLoadMoreError(normalizeAxiosError(err));
      setIsLoadingMore(false);
    }
  }, [isLoading, isLoadingMore, pageSize, pagination, timeRange, type]);

  return {
    tracks,
    artists,
    pagination,
    error,
    loadMoreError,
    isLoading,
    isLoadingMore,
    reload,
    loadMore,
  };
}
