import type { AlbumDto, ArtistDto, TrackDto } from '@melofy/shared';
import { api, type PaginatedResult } from '../../../shared/services/index.js';

export const DEFAULT_ARTIST_ALBUMS_LIMIT = 20;
export const DEFAULT_ARTISTS_DIRECTORY_LIMIT = 20;

export async function fetchPublicArtists(
  options: {
    limit?: number;
    offset?: number;
    q?: string;
  } = {},
  signal?: AbortSignal,
): Promise<PaginatedResult<ArtistDto>> {
  const trimmedQuery = options.q?.trim() ?? '';
  return api.getPaginated<ArtistDto>('/music/artists', {
    signal,
    params: {
      limit: options.limit ?? DEFAULT_ARTISTS_DIRECTORY_LIMIT,
      offset: options.offset ?? 0,
      ...(trimmedQuery.length > 0 ? { q: trimmedQuery } : {}),
    },
  });
}

export async function fetchArtistDetail(
  artistId: string,
  signal?: AbortSignal,
): Promise<ArtistDto> {
  return api.get<ArtistDto>(`/music/artists/${encodeURIComponent(artistId)}`, {
    signal,
  });
}

export async function fetchArtistAlbums(
  artistId: string,
  options: {
    limit?: number;
    offset?: number;
  } = {},
  signal?: AbortSignal,
): Promise<PaginatedResult<AlbumDto>> {
  return api.getPaginated<AlbumDto>(`/music/artists/${encodeURIComponent(artistId)}/albums`, {
    signal,
    params: {
      limit: options.limit ?? DEFAULT_ARTIST_ALBUMS_LIMIT,
      offset: options.offset ?? 0,
    },
  });
}

export async function fetchAlbumTracksForArtist(
  albumId: string,
  signal?: AbortSignal,
): Promise<PaginatedResult<TrackDto>> {
  return api.getPaginated<TrackDto>(`/music/albums/${encodeURIComponent(albumId)}/tracks`, {
    signal,
    params: {
      limit: 50,
      offset: 0,
    },
  });
}
