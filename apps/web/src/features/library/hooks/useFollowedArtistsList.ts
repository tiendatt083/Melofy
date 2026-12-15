import type { FollowedArtistEntryDto, PaginationMeta } from '@melofy/shared';
import { useCallback, useEffect, useState } from 'react';
import {
  isAbortError,
  normalizeAxiosError,
  type ApiClientError,
} from '../../../shared/services/index.js';
import { useOptionalFollowedArtists } from '../context/FollowedArtistsContext.js';
import { DEFAULT_FOLLOWING_PAGE_LIMIT, fetchFollowedArtistsPage } from '../services/followApi.js';

export interface UseFollowedArtistsListResult {
  items: readonly FollowedArtistEntryDto[];
  pagination: PaginationMeta | null;
  error: ApiClientError | null;
  loadMoreError: ApiClientError | null;
  isLoading: boolean;
  isLoadingMore: boolean;
  reload: () => void;
  loadMore: () => Promise<void>;
}

export function useFollowedArtistsList(
  pageSize = DEFAULT_FOLLOWING_PAGE_LIMIT,
): UseFollowedArtistsListResult {
  const followedCtx = useOptionalFollowedArtists();
  const revision = followedCtx?.revision ?? 0;

  const [items, setItems] = useState<FollowedArtistEntryDto[]>([]);
  const [pagination, setPagination] = useState<PaginationMeta | null>(null);
  const [error, setError] = useState<ApiClientError | null>(null);
  const [loadMoreError, setLoadMoreError] = useState<ApiClientError | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [reloadTick, setReloadTick] = useState(0);

  const reload = useCallback(() => {
    setReloadTick((prev) => prev + 1);
  }, []);

  useEffect(() => {
    const controller = new AbortController();

    const run = async () => {
      setIsLoading(true);
      setError(null);
      setLoadMoreError(null);
      try {
        const page = await fetchFollowedArtistsPage(
          { limit: pageSize, offset: 0, skipAuthRedirect: true },
          controller.signal,
        );
        if (controller.signal.aborted) {
          return;
        }
        setItems(page.items);
        setPagination(page.pagination);
      } catch (err) {
        if (isAbortError(err) || controller.signal.aborted) {
          return;
        }
        setError(normalizeAxiosError(err));
      } finally {
        if (!controller.signal.aborted) {
          setIsLoading(false);
        }
      }
    };

    void run();

    return () => {
      controller.abort();
    };
  }, [pageSize, reloadTick, revision]);

  const loadMore = useCallback(async () => {
    if (!pagination?.hasMore || isLoadingMore) {
      return;
    }

    setIsLoadingMore(true);
    setLoadMoreError(null);
    try {
      const nextOffset = pagination.offset + items.length;
      const page = await fetchFollowedArtistsPage({
        limit: pageSize,
        offset: nextOffset,
        skipAuthRedirect: true,
      });
      setItems((prev) => {
        const seen = new Set(prev.map((item) => item.artist.id));
        const additions = page.items.filter((item) => !seen.has(item.artist.id));
        return [...prev, ...additions];
      });
      setPagination(page.pagination);
    } catch (err) {
      if (!isAbortError(err)) {
        setLoadMoreError(normalizeAxiosError(err));
      }
    } finally {
      setIsLoadingMore(false);
    }
  }, [isLoadingMore, items.length, pageSize, pagination]);

  return {
    items,
    pagination,
    error,
    loadMoreError,
    isLoading,
    isLoadingMore,
    reload,
    loadMore,
  };
}
