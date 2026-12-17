import type { AlbumDto, ArtistDto, TrackDto } from '@melofy/shared';
import { useCallback, useEffect, useState } from 'react';
import {
  isAbortError,
  normalizeAxiosError,
  type ApiClientError,
} from '../../../shared/services/index.js';
import {
  fetchCreatorAlbums,
  fetchCreatorArtists,
  fetchCreatorTracks,
} from '../services/creatorApi.js';

export interface UseCreatorStudioResult {
  artists: ArtistDto[];
  albums: AlbumDto[];
  tracks: TrackDto[];
  isLoading: boolean;
  error: ApiClientError | null;
  refetch: () => void;
  upsertArtist: (artist: ArtistDto) => void;
  removeArtist: (artistId: string) => void;
  upsertAlbum: (album: AlbumDto) => void;
  removeAlbum: (albumId: string) => void;
  addTrack: (track: TrackDto) => void;
  updateTrackInList: (track: TrackDto) => void;
  removeTrack: (trackId: string) => void;
}

export function useCreatorStudio(): UseCreatorStudioResult {
  const [artists, setArtists] = useState<ArtistDto[]>([]);
  const [albums, setAlbums] = useState<AlbumDto[]>([]);
  const [tracks, setTracks] = useState<TrackDto[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<ApiClientError | null>(null);
  const [refreshTick, setRefreshTick] = useState(0);

  const refetch = useCallback(() => {
    setRefreshTick((tick) => tick + 1);
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    setIsLoading(true);
    setError(null);

    const loadAll = async () => {
      try {
        const [artistsPage, albumsPage, tracksPage] = await Promise.all([
          fetchCreatorArtists({}, controller.signal),
          fetchCreatorAlbums({}, controller.signal),
          fetchCreatorTracks({}, controller.signal),
        ]);
        if (controller.signal.aborted) {
          return;
        }
        setArtists(artistsPage.items);
        setAlbums(albumsPage.items);
        setTracks(tracksPage.items);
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

    void loadAll();

    return () => {
      controller.abort();
    };
  }, [refreshTick]);

  const upsertArtist = useCallback((artist: ArtistDto) => {
    setArtists((prev) => {
      const idx = prev.findIndex((item) => item.id === artist.id);
      if (idx >= 0) {
        return prev.map((item) => (item.id === artist.id ? artist : item));
      }
      return [artist, ...prev];
    });
    setAlbums((prev) =>
      prev.map((album) =>
        album.artistIds.includes(artist.id)
          ? {
              ...album,
              artistNames: album.artistIds.map((id, i) =>
                id === artist.id ? artist.name : (album.artistNames[i] ?? artist.name),
              ),
            }
          : album,
      ),
    );
  }, []);

  const removeArtist = useCallback((artistId: string) => {
    setArtists((prev) => prev.filter((item) => item.id !== artistId));
    setAlbums((prev) => {
      const removedAlbumIds = new Set(
        prev.filter((album) => album.artistIds.includes(artistId)).map((album) => album.id),
      );
      if (removedAlbumIds.size > 0) {
        setTracks((prevTracks) =>
          prevTracks.filter((track) => !(track.albumId && removedAlbumIds.has(track.albumId))),
        );
      }
      return prev.filter((album) => !album.artistIds.includes(artistId));
    });
  }, []);

  const upsertAlbum = useCallback(
    (album: AlbumDto, orderedTrackIds?: readonly string[]) => {
      const trackOrder = orderedTrackIds
        ? new Map(orderedTrackIds.map((trackId, index) => [trackId, index + 1]))
        : null;
      const impactedOtherAlbums = new Map<string, number>();

      if (trackOrder) {
        for (const track of tracks) {
          if (trackOrder.has(track.id) && track.albumId && track.albumId !== album.id) {
            impactedOtherAlbums.set(
              track.albumId,
              (impactedOtherAlbums.get(track.albumId) ?? 0) + 1,
            );
          }
        }
      }

      setAlbums((prev) => {
        const exists = prev.some((item) => item.id === album.id);
        const base = exists
          ? prev.map((item) => (item.id === album.id ? album : item))
          : [album, ...prev];
        if (impactedOtherAlbums.size === 0) return base;
        return base.map((item) => {
          const removed = impactedOtherAlbums.get(item.id);
          return removed && item.id !== album.id
            ? { ...item, totalTracks: Math.max(0, (item.totalTracks ?? 0) - removed) }
            : item;
        });
      });

      setTracks((prev) =>
        prev.map((track) => {
          if (trackOrder) {
            const nextNum = trackOrder.get(track.id);
            if (nextNum !== undefined) {
              return {
                ...track,
                albumId: album.id,
                albumTitle: album.title,
                trackNumber: nextNum,
              };
            }
            if (track.albumId === album.id) {
              return {
                ...track,
                albumId: null,
                albumTitle: null,
                trackNumber: 1,
              };
            }
            return track;
          }
          return track.albumId === album.id ? { ...track, albumTitle: album.title } : track;
        }),
      );
    },
    [tracks],
  );

  const removeAlbum = useCallback((albumId: string) => {
    setAlbums((prev) => prev.filter((item) => item.id !== albumId));
    setTracks((prev) => prev.filter((track) => track.albumId !== albumId));
  }, []);

  const addTrack = useCallback((track: TrackDto) => {
    setTracks((prev) => [track, ...prev]);
    setAlbums((prev) =>
      prev.map((album) =>
        album.id === track.albumId
          ? { ...album, totalTracks: (album.totalTracks ?? 0) + 1 }
          : album,
      ),
    );
  }, []);

  const updateTrackInList = useCallback((track: TrackDto) => {
    setTracks((prev) => prev.map((item) => (item.id === track.id ? track : item)));
  }, []);

  const removeTrack = useCallback((trackId: string) => {
    setTracks((prev) => {
      const target = prev.find((item) => item.id === trackId);
      if (target) {
        setAlbums((prevAlbums) =>
          prevAlbums.map((album) =>
            album.id === target.albumId
              ? { ...album, totalTracks: Math.max(0, (album.totalTracks ?? 1) - 1) }
              : album,
          ),
        );
      }
      return prev.filter((item) => item.id !== trackId);
    });
  }, []);

  return {
    artists,
    albums,
    tracks,
    isLoading,
    error,
    refetch,
    upsertArtist,
    removeArtist,
    upsertAlbum,
    removeAlbum,
    addTrack,
    updateTrackInList,
    removeTrack,
  };
}
