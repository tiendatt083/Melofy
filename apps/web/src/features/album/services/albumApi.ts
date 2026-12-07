import type { AlbumDto, TrackDto } from '@melofy/shared';
import { api, type PaginatedResult } from '../../../shared/services/index.js';

export const DEFAULT_ALBUM_TRACKS_LIMIT = 20;

export async function fetchAlbumDetail(albumId: string, signal?: AbortSignal): Promise<AlbumDto> {
  return api.get<AlbumDto>(`/music/albums/${encodeURIComponent(albumId)}`, {
    signal,
  });
}

export async function fetchAlbumTracks(
  albumId: string,
  options: {
    limit?: number;
    offset?: number;
  } = {},
  signal?: AbortSignal,
): Promise<PaginatedResult<TrackDto>> {
  return api.getPaginated<TrackDto>(`/music/albums/${encodeURIComponent(albumId)}/tracks`, {
    signal,
    params: {
      limit: options.limit ?? DEFAULT_ALBUM_TRACKS_LIMIT,
      offset: options.offset ?? 0,
    },
  });
}
