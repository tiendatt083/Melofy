import type { AlbumDto, ArtistDto, MusicSource, TrackDto } from '@melofy/shared';
import { api, type PaginatedResult } from '../../../shared/services/index.js';

export const DEFAULT_ARTIST_ALBUMS_LIMIT = 20;

export async function fetchArtistDetail(
  artistId: string,
  source: MusicSource = 'demo',
  signal?: AbortSignal,
): Promise<ArtistDto> {
  return api.get<ArtistDto>(`/music/artists/${encodeURIComponent(artistId)}`, {
    signal,
    params: { source },
  });
}

export async function fetchArtistAlbums(
  artistId: string,
  options: {
    source?: MusicSource;
    limit?: number;
    offset?: number;
  } = {},
  signal?: AbortSignal,
): Promise<PaginatedResult<AlbumDto>> {
  return api.getPaginated<AlbumDto>(`/music/artists/${encodeURIComponent(artistId)}/albums`, {
    signal,
    params: {
      source: options.source ?? 'demo',
      limit: options.limit ?? DEFAULT_ARTIST_ALBUMS_LIMIT,
      offset: options.offset ?? 0,
    },
  });
}

export async function fetchAlbumTracksForArtist(
  albumId: string,
  source: MusicSource = 'demo',
  signal?: AbortSignal,
): Promise<PaginatedResult<TrackDto>> {
  return api.getPaginated<TrackDto>(`/music/albums/${encodeURIComponent(albumId)}/tracks`, {
    signal,
    params: {
      source,
      limit: 50,
      offset: 0,
    },
  });
}
