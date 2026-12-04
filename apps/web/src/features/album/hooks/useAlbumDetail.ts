import type { AlbumDto, MusicSource, PaginationMeta, TrackDto } from '@melofy/shared';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ApiClientError,
  isAbortError,
  normalizeAxiosError,
} from '../../../shared/services/index.js';
import {
  DEFAULT_ALBUM_TRACKS_LIMIT,
  fetchAlbumDetail,
  fetchAlbumTracks,
} from '../services/albumApi.js';

export interface UseAlbumDetailResult {
  album: AlbumDto | null;
  tracks: TrackDto[];
  tracksPagination: PaginationMeta | null;
  isTracksComplete: boolean;
  totalDurationMs: number | null;
  error: ApiClientError | null;
  loadMoreError: ApiClientError | null;
  isLoading: boolean;
  isLoadingMoreTracks: boolean;
  reload: () => void;
  loadMoreTracks: () => Promise<void>;
}

function mergeUniqueTracks(
  existing: readonly TrackDto[],
  incoming: readonly TrackDto[],
): TrackDto[] {
  const seen = new Set(existing.map((item) => item.id));
  const next = [...existing];
  for (const track of incoming) {
    if (!seen.has(track.id)) {
      seen.add(track.id);
      next.push(track);
    }
  }
  return next;
}

/**
 * Fetches album detail + paginated tracks with AbortController & generation guards.
 * Computes total duration ONLY when the full track list has finished loading.
 */
export function useAlbumDetail(
  albumId: string | undefined,
  source: MusicSource = 'demo',
): UseAlbumDetailResult {
  const [album, setAlbum] = useState<AlbumDto | null>(null);
  const [tracks, setTracks] = useState<TrackDto[]>([]);
  const [tracksPagination, setTracksPagination] = useState<PaginationMeta | null>(null);
  const [error, setError] = useState<ApiClientError | null>(null);
  const [loadMoreError, setLoadMoreError] = useState<ApiClientError | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isLoadingMoreTracks, setIsLoadingMoreTracks] = useState(false);
  const [reloadTick, setReloadTick] = useState(0);

  const generationRef = useRef(0);
  const loadMoreControllerRef = useRef<AbortController | null>(null);

  const reload = useCallback(() => {
    setReloadTick((prev) => prev + 1);
  }, []);

  useEffect(() => {
    const trimmedId = albumId?.trim() ?? '';
    const generation = ++generationRef.current;

    if (loadMoreControllerRef.current) {
      loadMoreControllerRef.current.abort();
      loadMoreControllerRef.current = null;
    }

    setAlbum(null);
    setTracks([]);
    setTracksPagination(null);
    setError(null);
    setLoadMoreError(null);
    setIsLoadingMoreTracks(false);

    if (!trimmedId) {
      setIsLoading(false);
      setError(
        new ApiClientError({
          status: 404,
          code: 'ALBUM_NOT_FOUND',
          message: 'Album not found',
        }),
      );
      return;
    }

    const controller = new AbortController();
    setIsLoading(true);

    const run = async () => {
      try {
        const [albumDto, tracksPage] = await Promise.all([
          fetchAlbumDetail(trimmedId, source, controller.signal),
          fetchAlbumTracks(
            trimmedId,
            { source, limit: DEFAULT_ALBUM_TRACKS_LIMIT, offset: 0 },
            controller.signal,
          ),
        ]);

        if (generation !== generationRef.current || controller.signal.aborted) {
          return;
        }

        setAlbum(albumDto);
        setTracks(tracksPage.items);
        setTracksPagination(tracksPage.pagination);
        setError(null);
        setIsLoading(false);
      } catch (err) {
        if (generation !== generationRef.current || isAbortError(err)) {
          return;
        }
        setError(normalizeAxiosError(err));
        setAlbum(null);
        setTracks([]);
        setTracksPagination(null);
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
  }, [albumId, reloadTick, source]);

  const loadMoreTracks = useCallback(async () => {
    const trimmedId = albumId?.trim() ?? '';
    if (!trimmedId || !album || !tracksPagination?.hasMore || isLoading || isLoadingMoreTracks) {
      return;
    }

    if (loadMoreControllerRef.current) {
      loadMoreControllerRef.current.abort();
    }
    const controller = new AbortController();
    loadMoreControllerRef.current = controller;

    const capturedGeneration = generationRef.current;
    const nextOffset = Math.max(tracks.length, tracksPagination.offset + tracksPagination.limit);

    setIsLoadingMoreTracks(true);
    setLoadMoreError(null);

    try {
      const nextPage = await fetchAlbumTracks(
        trimmedId,
        {
          source,
          limit: tracksPagination.limit || DEFAULT_ALBUM_TRACKS_LIMIT,
          offset: nextOffset,
        },
        controller.signal,
      );

      if (capturedGeneration !== generationRef.current || controller.signal.aborted) {
        return;
      }

      setTracks((prev) => mergeUniqueTracks(prev, nextPage.items));
      setTracksPagination(nextPage.pagination);
      setIsLoadingMoreTracks(false);
    } catch (err) {
      if (capturedGeneration !== generationRef.current || isAbortError(err)) {
        return;
      }
      setLoadMoreError(normalizeAxiosError(err));
      setIsLoadingMoreTracks(false);
    }
  }, [album, albumId, isLoading, isLoadingMoreTracks, source, tracks.length, tracksPagination]);

  const isTracksComplete = Boolean(
    album &&
    tracksPagination &&
    !tracksPagination.hasMore &&
    !loadMoreError &&
    !isLoadingMoreTracks &&
    tracks.length > 0 &&
    (album.totalTracks === null || tracks.length >= album.totalTracks),
  );

  const totalDurationMs = isTracksComplete
    ? tracks.reduce((sum, track) => sum + Math.max(0, track.durationMs), 0)
    : null;

  return {
    album,
    tracks,
    tracksPagination,
    isTracksComplete,
    totalDurationMs,
    error,
    loadMoreError,
    isLoading,
    isLoadingMoreTracks,
    reload,
    loadMoreTracks,
  };
}
