import type { AdminTrackModerationDto, TrackStatus } from '@melofy/shared';
import { useCallback, useEffect, useState } from 'react';
import {
  isAbortError,
  normalizeAxiosError,
  type ApiClientError,
} from '../../../shared/services/index.js';
import {
  deleteAdminTrack,
  fetchAdminTracks,
  setAdminTrackVisibility,
} from '../services/adminApi.js';

export type AdminTrackStatusFilter = 'ALL' | TrackStatus;

export function useAdminTracks() {
  const [statusFilter, setStatusFilter] = useState<AdminTrackStatusFilter>('ALL');
  const [searchInput, setSearchInput] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [tracks, setTracks] = useState<AdminTrackModerationDto[]>([]);
  const [hasMore, setHasMore] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [error, setError] = useState<ApiClientError | null>(null);
  const [pendingTrackIds, setPendingTrackIds] = useState<Set<string>>(() => new Set());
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
        const page = await fetchAdminTracks(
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
        setTracks(page.items);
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
      const page = await fetchAdminTracks({
        status: statusFilter === 'ALL' ? undefined : statusFilter,
        q: debouncedQuery || undefined,
        offset: tracks.length,
      });
      setTracks((prev) => [...prev, ...page.items]);
      setHasMore(page.pagination.hasMore);
    } catch (err) {
      setError(normalizeAxiosError(err));
    } finally {
      setIsLoadingMore(false);
    }
  }, [debouncedQuery, hasMore, isLoadingMore, statusFilter, tracks.length]);

  const toggleVisibility = useCallback(
    async (track: AdminTrackModerationDto) => {
      const nextStatus: TrackStatus = track.status === 'PUBLISHED' ? 'HIDDEN' : 'PUBLISHED';
      setPendingTrackIds((prev) => new Set(prev).add(track.id));
      try {
        const updated = await setAdminTrackVisibility(track.id, nextStatus);
        setTracks((prev) => {
          const next = prev.map((item) =>
            item.id === updated.id
              ? { ...item, ...updated, ownerDisplayName: item.ownerDisplayName }
              : item,
          );
          return statusFilter === 'ALL'
            ? next
            : next.filter((item) => item.status === statusFilter);
        });
        return updated;
      } finally {
        setPendingTrackIds((prev) => {
          const next = new Set(prev);
          next.delete(track.id);
          return next;
        });
      }
    },
    [statusFilter],
  );

  const deleteTrack = useCallback(async (trackId: string) => {
    setPendingTrackIds((prev) => new Set(prev).add(trackId));
    try {
      await deleteAdminTrack(trackId);
      setTracks((prev) => prev.filter((item) => item.id !== trackId));
    } finally {
      setPendingTrackIds((prev) => {
        const next = new Set(prev);
        next.delete(trackId);
        return next;
      });
    }
  }, []);

  return {
    statusFilter,
    setStatusFilter,
    searchInput,
    setSearchInput,
    tracks,
    hasMore,
    isLoading,
    isLoadingMore,
    error,
    pendingTrackIds,
    refetch,
    loadMore,
    toggleVisibility,
    deleteTrack,
  };
}
