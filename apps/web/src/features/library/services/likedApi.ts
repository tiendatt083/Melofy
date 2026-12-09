import { MELOFY_LIMITS, type LikedTrackEntryDto } from '@melofy/shared';
import { api, type PaginatedResult } from '../../../shared/services/index.js';

export const DEFAULT_LIKED_PAGE_LIMIT = MELOFY_LIMITS.PAGINATION_DEFAULT_LIMIT;

export interface FetchLikedSongsOptions {
  limit?: number;
  offset?: number;
  skipAuthRedirect?: boolean;
}

export interface LikeTrackResponseDto {
  liked: boolean;
  trackId: string;
  likedAt: string;
}

export async function fetchLikedSongsPage(
  options: FetchLikedSongsOptions = {},
  signal?: AbortSignal,
): Promise<PaginatedResult<LikedTrackEntryDto>> {
  const limit = options.limit ?? DEFAULT_LIKED_PAGE_LIMIT;
  const offset = options.offset ?? 0;

  return api.getPaginated<LikedTrackEntryDto>('/library/liked', {
    params: { limit, offset },
    signal,
    skipAuthRedirect: options.skipAuthRedirect,
  });
}

export async function likeTrack(
  trackId: string,
  signal?: AbortSignal,
): Promise<LikeTrackResponseDto> {
  return api.put<LikeTrackResponseDto>(
    `/library/liked/tracks/${encodeURIComponent(trackId)}`,
    undefined,
    { signal },
  );
}

export async function unlikeTrack(trackId: string, signal?: AbortSignal): Promise<void> {
  await api.delete<void>(`/library/liked/tracks/${encodeURIComponent(trackId)}`, {
    signal,
  });
}
