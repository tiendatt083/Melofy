import type { PaginationMeta, PlaylistDetailDto, PlaylistSummaryDto } from '@melofy/shared';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  isAbortError,
  normalizeAxiosError,
  type ApiClientError,
} from '../../../shared/services/index.js';
import {
  DEFAULT_PLAYLISTS_PAGE_LIMIT,
  fetchPlaylistsPage,
  toPlaylistSummary,
} from '../../playlist/index.js';

export interface UseLibraryPlaylistsResult {
  playlists: PlaylistSummaryDto[];
  pagination: PaginationMeta | null;
  error: ApiClientError | null;
  loadMoreError: ApiClientError | null;
  isLoading: boolean;
  isLoadingMore: boolean;
  reload: () => void;
  loadMore: () => Promise<void>;
  prependPlaylist: (created: PlaylistDetailDto) => void;
}

function mergeUniquePlaylists(
  existing: readonly PlaylistSummaryDto[],
  incoming: readonly PlaylistSummaryDto[],
): PlaylistSummaryDto[] {
  const seen = new Set(existing.map((item) => item.id));
  const next = [...existing];
  for (const playlist of incoming) {
    if (!seen.has(playlist.id)) {
      seen.add(playlist.id);
      next.push(playlist);
    }
  }
  return next;
}

export function useLibraryPlaylists(
  pageSize: number = DEFAULT_PLAYLISTS_PAGE_LIMIT,
): UseLibraryPlaylistsResult {
  const [playlists, setPlaylists] = useState<PlaylistSummaryDto[]>([]);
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
        const result = await fetchPlaylistsPage({ limit: pageSize, offset: 0 }, controller.signal);
        if (generation !== generationRef.current || controller.signal.aborted) {
          return;
        }
        setPlaylists(result.items);
        setPagination(result.pagination);
        setError(null);
        setIsLoading(false);
      } catch (err) {
        if (generation !== generationRef.current || isAbortError(err)) {
          return;
        }
        setError(normalizeAxiosError(err));
        setPlaylists([]);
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
      const nextPage = await fetchPlaylistsPage(
        { limit: pageSize, offset: nextOffset },
        controller.signal,
      );
      if (capturedGeneration !== generationRef.current || controller.signal.aborted) {
        return;
      }
      setPlaylists((prev) => mergeUniquePlaylists(prev, nextPage.items));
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

  const prependPlaylist = useCallback((created: PlaylistDetailDto) => {
    const summary = toPlaylistSummary(created);
    setPlaylists((prev) => [summary, ...prev.filter((item) => item.id !== summary.id)]);
    setPagination((prev) => (prev ? { ...prev, offset: prev.offset + 1 } : prev));
  }, []);

  return {
    playlists,
    pagination,
    error,
    loadMoreError,
    isLoading,
    isLoadingMore,
    reload,
    loadMore,
    prependPlaylist,
  };
}
