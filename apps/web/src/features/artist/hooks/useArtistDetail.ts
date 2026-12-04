import type { AlbumDto, ArtistDto, MusicSource, PaginationMeta, TrackDto } from '@melofy/shared';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ApiClientError,
  isAbortError,
  normalizeAxiosError,
} from '../../../shared/services/index.js';
import {
  DEFAULT_ARTIST_ALBUMS_LIMIT,
  fetchAlbumTracksForArtist,
  fetchArtistAlbums,
  fetchArtistDetail,
} from '../services/artistApi.js';

export interface UseArtistDetailResult {
  artist: ArtistDto | null;
  albums: AlbumDto[];
  albumsPagination: PaginationMeta | null;
  tracks: TrackDto[];
  error: ApiClientError | null;
  tracksError: ApiClientError | null;
  loadMoreError: ApiClientError | null;
  isLoading: boolean;
  isTracksLoading: boolean;
  isLoadingMoreAlbums: boolean;
  reload: () => void;
  loadMoreAlbums: () => Promise<void>;
}

function mergeUniqueById<T extends { id: string }>(
  existing: readonly T[],
  incoming: readonly T[],
): T[] {
  const seen = new Set(existing.map((item) => item.id));
  const next = [...existing];
  for (const item of incoming) {
    if (!seen.has(item.id)) {
      seen.add(item.id);
      next.push(item);
    }
  }
  return next;
}

async function loadTracksForAlbums(
  albums: readonly AlbumDto[],
  artistId: string,
  source: MusicSource,
  signal: AbortSignal,
): Promise<TrackDto[]> {
  if (source !== 'demo' || albums.length === 0) {
    return [];
  }

  const responses = await Promise.all(
    albums.map((album) => fetchAlbumTracksForArtist(album.id, source, signal)),
  );

  const merged = responses.flatMap((res) => res.items);
  const artistTracks = merged.filter((track) => track.artistIds.includes(artistId));
  return mergeUniqueById([], artistTracks.length > 0 ? artistTracks : merged);
}

/**
 * Loads artist detail, paginated artist albums, and demo album tracks via approved endpoints.
 * Never calls deprecated artist top endpoints; cancels previous requests on ID/source change.
 */
export function useArtistDetail(
  artistId: string | undefined,
  source: MusicSource = 'demo',
): UseArtistDetailResult {
  const [artist, setArtist] = useState<ArtistDto | null>(null);
  const [albums, setAlbums] = useState<AlbumDto[]>([]);
  const [albumsPagination, setAlbumsPagination] = useState<PaginationMeta | null>(null);
  const [tracks, setTracks] = useState<TrackDto[]>([]);

  const [error, setError] = useState<ApiClientError | null>(null);
  const [tracksError, setTracksError] = useState<ApiClientError | null>(null);
  const [loadMoreError, setLoadMoreError] = useState<ApiClientError | null>(null);

  const [isLoading, setIsLoading] = useState(true);
  const [isTracksLoading, setIsTracksLoading] = useState(false);
  const [isLoadingMoreAlbums, setIsLoadingMoreAlbums] = useState(false);

  const [reloadTick, setReloadTick] = useState(0);
  const generationRef = useRef(0);
  const loadMoreControllerRef = useRef<AbortController | null>(null);

  const reload = useCallback(() => {
    setReloadTick((prev) => prev + 1);
  }, []);

  useEffect(() => {
    const trimmedId = artistId?.trim() ?? '';
    const generation = ++generationRef.current;

    if (loadMoreControllerRef.current) {
      loadMoreControllerRef.current.abort();
      loadMoreControllerRef.current = null;
    }

    setArtist(null);
    setAlbums([]);
    setAlbumsPagination(null);
    setTracks([]);
    setError(null);
    setTracksError(null);
    setLoadMoreError(null);
    setIsLoadingMoreAlbums(false);

    if (!trimmedId) {
      setIsLoading(false);
      setIsTracksLoading(false);
      setError(
        new ApiClientError({
          status: 404,
          code: 'ARTIST_NOT_FOUND',
          message: 'Artist not found',
        }),
      );
      return;
    }

    const controller = new AbortController();
    setIsLoading(true);
    setIsTracksLoading(false);

    const run = async () => {
      try {
        const [artistDto, albumsPage] = await Promise.all([
          fetchArtistDetail(trimmedId, source, controller.signal),
          fetchArtistAlbums(
            trimmedId,
            { source, limit: DEFAULT_ARTIST_ALBUMS_LIMIT, offset: 0 },
            controller.signal,
          ),
        ]);

        if (generation !== generationRef.current || controller.signal.aborted) {
          return;
        }

        setArtist(artistDto);
        setAlbums(albumsPage.items);
        setAlbumsPagination(albumsPage.pagination);
        setError(null);
        setIsLoading(false);

        if (source === 'demo' && albumsPage.items.length > 0) {
          setIsTracksLoading(true);
          try {
            const albumTracks = await loadTracksForAlbums(
              albumsPage.items,
              artistDto.id,
              source,
              controller.signal,
            );
            if (generation !== generationRef.current || controller.signal.aborted) {
              return;
            }
            setTracks(albumTracks);
            setTracksError(null);
          } catch (trackErr) {
            if (generation !== generationRef.current || isAbortError(trackErr)) {
              return;
            }
            setTracksError(normalizeAxiosError(trackErr));
          } finally {
            if (generation === generationRef.current && !controller.signal.aborted) {
              setIsTracksLoading(false);
            }
          }
        }
      } catch (err) {
        if (generation !== generationRef.current || isAbortError(err)) {
          return;
        }
        setError(normalizeAxiosError(err));
        setArtist(null);
        setAlbums([]);
        setAlbumsPagination(null);
        setTracks([]);
        setIsLoading(false);
        setIsTracksLoading(false);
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
  }, [artistId, reloadTick, source]);

  const loadMoreAlbums = useCallback(async () => {
    const trimmedId = artistId?.trim() ?? '';
    if (!trimmedId || !artist || !albumsPagination?.hasMore || isLoading || isLoadingMoreAlbums) {
      return;
    }

    if (loadMoreControllerRef.current) {
      loadMoreControllerRef.current.abort();
    }
    const controller = new AbortController();
    loadMoreControllerRef.current = controller;

    const capturedGeneration = generationRef.current;
    const nextOffset = Math.max(albums.length, albumsPagination.offset + albumsPagination.limit);

    setIsLoadingMoreAlbums(true);
    setLoadMoreError(null);

    try {
      const nextPage = await fetchArtistAlbums(
        trimmedId,
        {
          source,
          limit: albumsPagination.limit || DEFAULT_ARTIST_ALBUMS_LIMIT,
          offset: nextOffset,
        },
        controller.signal,
      );

      if (capturedGeneration !== generationRef.current || controller.signal.aborted) {
        return;
      }

      setAlbums((prev) => mergeUniqueById(prev, nextPage.items));
      setAlbumsPagination(nextPage.pagination);
      setIsLoadingMoreAlbums(false);

      if (source === 'demo' && nextPage.items.length > 0) {
        try {
          const extraTracks = await loadTracksForAlbums(
            nextPage.items,
            artist.id,
            source,
            controller.signal,
          );
          if (capturedGeneration !== generationRef.current || controller.signal.aborted) {
            return;
          }
          setTracks((prev) => mergeUniqueById(prev, extraTracks));
        } catch (trackErr) {
          if (capturedGeneration !== generationRef.current || isAbortError(trackErr)) {
            return;
          }
          setTracksError(normalizeAxiosError(trackErr));
        }
      }
    } catch (err) {
      if (capturedGeneration !== generationRef.current || isAbortError(err)) {
        return;
      }
      setLoadMoreError(normalizeAxiosError(err));
      setIsLoadingMoreAlbums(false);
    }
  }, [albums.length, albumsPagination, artist, artistId, isLoading, isLoadingMoreAlbums, source]);

  return {
    artist,
    albums,
    albumsPagination,
    tracks,
    error,
    tracksError,
    loadMoreError,
    isLoading,
    isTracksLoading,
    isLoadingMoreAlbums,
    reload,
    loadMoreAlbums,
  };
}
