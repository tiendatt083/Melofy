import type { PlaylistDetailDto } from '@melofy/shared';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ApiClientError,
  isAbortError,
  normalizeAxiosError,
} from '../../../shared/services/index.js';
import { fetchPlaylistDetail } from '../services/playlistApi.js';

export interface UsePlaylistDetailResult {
  playlist: PlaylistDetailDto | null;
  error: ApiClientError | null;
  isLoading: boolean;
  isNotFound: boolean;
  reload: () => void;
  refreshNow: () => Promise<PlaylistDetailDto | null>;
  setPlaylist: (playlist: PlaylistDetailDto) => void;
}

export function usePlaylistDetail(playlistId: string | undefined): UsePlaylistDetailResult {
  const [playlist, setPlaylistState] = useState<PlaylistDetailDto | null>(null);
  const [error, setError] = useState<ApiClientError | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [reloadTick, setReloadTick] = useState(0);

  const generationRef = useRef(0);
  const refreshControllerRef = useRef<AbortController | null>(null);

  const reload = useCallback(() => {
    setReloadTick((prev) => prev + 1);
  }, []);

  useEffect(() => {
    const trimmedId = playlistId?.trim() ?? '';
    const generation = ++generationRef.current;

    if (refreshControllerRef.current) {
      refreshControllerRef.current.abort();
      refreshControllerRef.current = null;
    }

    setPlaylistState(null);
    setError(null);

    if (!trimmedId) {
      setIsLoading(false);
      setError(
        new ApiClientError({
          status: 404,
          code: 'PLAYLIST_NOT_FOUND',
          message: 'Playlist not found',
        }),
      );
      return;
    }

    const controller = new AbortController();
    setIsLoading(true);

    const run = async () => {
      try {
        const detail = await fetchPlaylistDetail(trimmedId, controller.signal);
        if (generation !== generationRef.current || controller.signal.aborted) {
          return;
        }
        setPlaylistState(detail);
        setError(null);
        setIsLoading(false);
      } catch (err) {
        if (generation !== generationRef.current || isAbortError(err)) {
          return;
        }
        setError(normalizeAxiosError(err));
        setPlaylistState(null);
        setIsLoading(false);
      }
    };

    void run();

    return () => {
      controller.abort();
      if (refreshControllerRef.current) {
        refreshControllerRef.current.abort();
        refreshControllerRef.current = null;
      }
    };
  }, [playlistId, reloadTick]);

  const refreshNow = useCallback(async (): Promise<PlaylistDetailDto | null> => {
    const trimmedId = playlistId?.trim() ?? '';
    if (!trimmedId) {
      return null;
    }
    if (refreshControllerRef.current) {
      refreshControllerRef.current.abort();
    }
    const controller = new AbortController();
    refreshControllerRef.current = controller;
    const capturedGeneration = generationRef.current;

    try {
      const latest = await fetchPlaylistDetail(trimmedId, controller.signal);
      if (capturedGeneration !== generationRef.current || controller.signal.aborted) {
        return null;
      }
      setPlaylistState(latest);
      setError(null);
      return latest;
    } catch (err) {
      if (capturedGeneration !== generationRef.current || isAbortError(err)) {
        return null;
      }
      setError(normalizeAxiosError(err));
      return null;
    }
  }, [playlistId]);

  const setPlaylist = useCallback((updated: PlaylistDetailDto) => {
    setPlaylistState(updated);
    setError(null);
  }, []);

  const isNotFound =
    error !== null &&
    (error.status === 404 ||
      error.code === 'PLAYLIST_NOT_FOUND' ||
      error.code === 'RESOURCE_NOT_FOUND' ||
      error.code === 'NOT_FOUND');

  return {
    playlist,
    error,
    isLoading,
    isNotFound,
    reload,
    refreshNow,
    setPlaylist,
  };
}
