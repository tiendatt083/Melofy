import {
  MELOFY_LIMITS,
  PlaylistAddTrackSchema,
  PlaylistCreateSchema,
  PlaylistPatchSchema,
  PlaylistReorderSchema,
  type PlaylistDetailDto,
  type PlaylistSummaryDto,
} from '@melofy/shared';
import { api, type PaginatedResult } from '../../../shared/services/index.js';

export const DEFAULT_PLAYLISTS_PAGE_LIMIT = MELOFY_LIMITS.PAGINATION_DEFAULT_LIMIT;

export interface FetchPlaylistsOptions {
  limit?: number;
  offset?: number;
}

export interface CreatePlaylistInput {
  name: string;
  description?: string | null;
}

export interface UpdatePlaylistInput {
  name?: string;
  description?: string | null;
  version: number;
}

export function toPlaylistSummary(playlist: PlaylistDetailDto): PlaylistSummaryDto {
  return {
    id: playlist.id,
    name: playlist.name,
    description: playlist.description,
    trackCount: playlist.tracks.length,
    coverUrl: playlist.tracks[0]?.track.coverUrl ?? null,
    version: playlist.version,
    createdAt: playlist.createdAt,
    updatedAt: playlist.updatedAt,
  };
}

export async function fetchPlaylistsPage(
  options: FetchPlaylistsOptions = {},
  signal?: AbortSignal,
): Promise<PaginatedResult<PlaylistSummaryDto>> {
  const limit = options.limit ?? DEFAULT_PLAYLISTS_PAGE_LIMIT;
  const offset = options.offset ?? 0;

  return api.getPaginated<PlaylistSummaryDto>('/playlists', {
    params: { limit, offset },
    signal,
  });
}

export async function fetchPlaylistDetail(
  id: string,
  signal?: AbortSignal,
): Promise<PlaylistDetailDto> {
  return api.get<PlaylistDetailDto>(`/playlists/${encodeURIComponent(id)}`, {
    signal,
  });
}

export async function createPlaylist(
  input: CreatePlaylistInput,
  signal?: AbortSignal,
): Promise<PlaylistDetailDto> {
  const parsed = PlaylistCreateSchema.parse({
    name: input.name,
    description: input.description ?? null,
  });

  return api.post<PlaylistDetailDto>('/playlists', parsed, {
    signal,
  });
}

export async function updatePlaylist(
  id: string,
  input: UpdatePlaylistInput,
  signal?: AbortSignal,
): Promise<PlaylistDetailDto> {
  const parsed = PlaylistPatchSchema.parse({
    ...(input.name !== undefined ? { name: input.name } : {}),
    ...(input.description !== undefined ? { description: input.description } : {}),
    version: input.version,
  });

  return api.patch<PlaylistDetailDto>(`/playlists/${encodeURIComponent(id)}`, parsed, {
    signal,
  });
}

export interface AddTrackToPlaylistInput {
  trackId: string;
  version: number;
}

export interface ReorderPlaylistTracksInput {
  itemIds: string[];
  version: number;
}

export async function addTrackToPlaylist(
  playlistId: string,
  input: AddTrackToPlaylistInput,
  signal?: AbortSignal,
): Promise<PlaylistDetailDto> {
  const parsed = PlaylistAddTrackSchema.parse({
    trackId: input.trackId,
    version: input.version,
  });

  return api.post<PlaylistDetailDto>(
    `/playlists/${encodeURIComponent(playlistId)}/tracks`,
    parsed,
    { signal },
  );
}

export async function removeTrackFromPlaylist(
  playlistId: string,
  itemId: string,
  version: number,
  signal?: AbortSignal,
): Promise<{ nextVersion?: number }> {
  const result = await api.delete<void>(
    `/playlists/${encodeURIComponent(playlistId)}/tracks/${encodeURIComponent(itemId)}`,
    {
      params: { version },
      signal,
    },
  );
  const rawVersion = result.headers['x-playlist-version'];
  const parsedVersion = rawVersion !== undefined ? Number.parseInt(rawVersion, 10) : Number.NaN;
  return {
    nextVersion: Number.isInteger(parsedVersion) && parsedVersion >= 0 ? parsedVersion : undefined,
  };
}

export async function reorderPlaylistTracks(
  playlistId: string,
  input: ReorderPlaylistTracksInput,
  signal?: AbortSignal,
): Promise<PlaylistDetailDto> {
  const parsed = PlaylistReorderSchema.parse({
    itemIds: input.itemIds,
    version: input.version,
  });

  return api.patch<PlaylistDetailDto>(
    `/playlists/${encodeURIComponent(playlistId)}/tracks/reorder`,
    parsed,
    { signal },
  );
}

export async function deletePlaylist(
  id: string,
  version?: number,
  signal?: AbortSignal,
): Promise<void> {
  await api.delete(`/playlists/${encodeURIComponent(id)}`, {
    params: version !== undefined ? { version } : undefined,
    signal,
  });
}
