import type { ArtistFollowStateDto, FollowedArtistEntryDto } from '@melofy/shared';
import { api, type PaginatedResult } from '../../../shared/services/index.js';

export const DEFAULT_FOLLOWING_PAGE_LIMIT = 24;

export interface FetchFollowedArtistsOptions {
  limit?: number;
  offset?: number;
  skipAuthRedirect?: boolean;
}

export async function fetchFollowedArtistsPage(
  {
    limit = DEFAULT_FOLLOWING_PAGE_LIMIT,
    offset = 0,
    skipAuthRedirect,
  }: FetchFollowedArtistsOptions = {},
  signal?: AbortSignal,
): Promise<PaginatedResult<FollowedArtistEntryDto>> {
  return api.getPaginated<FollowedArtistEntryDto>('/library/following', {
    params: { limit, offset },
    signal,
    skipAuthRedirect,
  });
}

export async function fetchArtistFollowStatus(
  artistId: string,
  signal?: AbortSignal,
): Promise<ArtistFollowStateDto> {
  return api.get<ArtistFollowStateDto>(
    `/library/following/artists/${encodeURIComponent(artistId)}`,
    { signal, skipAuthRedirect: true },
  );
}

export async function followArtist(artistId: string): Promise<ArtistFollowStateDto> {
  return api.put<ArtistFollowStateDto>(
    `/library/following/artists/${encodeURIComponent(artistId)}`,
    undefined,
  );
}

export async function unfollowArtist(artistId: string): Promise<ArtistFollowStateDto> {
  const response = await api.delete<ArtistFollowStateDto>(
    `/library/following/artists/${encodeURIComponent(artistId)}`,
  );
  return response.data;
}
