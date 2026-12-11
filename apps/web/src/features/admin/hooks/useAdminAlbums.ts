import type { AdminAlbumSummaryDto, TrackStatus } from '@melofy/shared';
import { useCallback, useEffect, useState } from 'react';
import {
  isAbortError,
  normalizeAxiosError,
  type ApiClientError,
} from '../../../shared/services/index.js';
import {
  deleteAdminAlbum,
  fetchAdminAlbums,
  setAdminAlbumVisibility,
} from '../services/adminApi.js';

export type AdminAlbumStatusFilter = 'ALL' | TrackStatus;

export function useAdminAlbums() {
  const [statusFilter, setStatusFilter] = useState<AdminAlbumStatusFilter>('ALL');
  const [searchInput, setSearchInput] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [albums, setAlbums] = useState<AdminAlbumSummaryDto[]>([]);
  const [hasMore, setHasMore] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [error, setError] = useState<ApiClientError | null>(null);
  const [pendingAlbumIds, setPendingAlbumIds] = useState<Set<string>>(() => new Set());
  const [refreshTick, setRefreshTick] = useState(0);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedQuery(searchInput.trim());
    }, 300);
    return () => {
      window.clearTimeout(timer);
    };
  }, [searchInput]);

  const refetch = useCallback(() => {
    setRefreshTick((tick) => tick + 1);
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    setIsLoading(true);
    setError(null);

    const run = async () => {
      try {
        const page = await fetchAdminAlbums(
          {
            status: statusFilter === 'ALL' ? undefined : statusFilter,
            q: debouncedQuery || undefined,
            offset: 0,
          },
          controller.signal,
        );
        if (controller.signal.aborted) {
          return;
        }
        setAlbums(page.items);
        setHasMore(page.pagination.hasMore);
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
  }, [debouncedQuery, refreshTick, statusFilter]);

  const loadMore = useCallback(async () => {
    if (isLoadingMore || !hasMore) return;
    setIsLoadingMore(true);
    try {
      const page = await fetchAdminAlbums({
        status: statusFilter === 'ALL' ? undefined : statusFilter,
        q: debouncedQuery || undefined,
        offset: albums.length,
      });
      setAlbums((prev) => [...prev, ...page.items]);
      setHasMore(page.pagination.hasMore);
    } catch (err) {
      setError(normalizeAxiosError(err));
    } finally {
      setIsLoadingMore(false);
    }
  }, [albums.length, debouncedQuery, hasMore, isLoadingMore, statusFilter]);

  const toggleVisibility = useCallback(
    async (album: AdminAlbumSummaryDto) => {
      const nextStatus: TrackStatus = album.status === 'PUBLISHED' ? 'HIDDEN' : 'PUBLISHED';
      setPendingAlbumIds((prev) => new Set(prev).add(album.id));
      try {
        const updated = await setAdminAlbumVisibility(album.id, nextStatus);
        setAlbums((prev) => {
          const next = prev.map((item) => (item.id === updated.id ? updated : item));
          return statusFilter === 'ALL'
            ? next
            : next.filter((item) => item.status === statusFilter);
        });
        return updated;
      } finally {
        setPendingAlbumIds((prev) => {
          const next = new Set(prev);
          next.delete(album.id);
          return next;
        });
      }
    },
    [statusFilter],
  );

  const deleteAlbum = useCallback(async (albumId: string) => {
    setPendingAlbumIds((prev) => new Set(prev).add(albumId));
    try {
      await deleteAdminAlbum(albumId);
      setAlbums((prev) => prev.filter((item) => item.id !== albumId));
    } finally {
      setPendingAlbumIds((prev) => {
        const next = new Set(prev);
        next.delete(albumId);
        return next;
      });
    }
  }, []);

  return {
    statusFilter,
    setStatusFilter,
    searchInput,
    setSearchInput,
    albums,
    hasMore,
    isLoading,
    isLoadingMore,
    error,
    pendingAlbumIds,
    refetch,
    loadMore,
    toggleVisibility,
    deleteAlbum,
  };
}
