import type { HomeResponseDto, PlaybackHistoryItemDto, TopTrackItemDto } from '@melofy/shared';
import { api } from '../../../shared/services/index.js';

export async function fetchHomeCatalog(signal?: AbortSignal): Promise<HomeResponseDto> {
  return api.get<HomeResponseDto>('/music/home', {
    signal,
  });
}

export async function fetchTopHomeTracks(signal?: AbortSignal): Promise<TopTrackItemDto[]> {
  const result = await api.getPaginated<TopTrackItemDto>('/music/top/tracks', {
    params: { timeRange: 'medium_term', limit: 5, offset: 0 },
    signal,
  });
  return result.items;
}

export async function fetchRecentHomeHistory(
  signal?: AbortSignal,
): Promise<PlaybackHistoryItemDto[]> {
  const result = await api.getPaginated<PlaybackHistoryItemDto>('/history', {
    params: { limit: 4, offset: 0 },
    signal,
    skipAuthRedirect: true,
  });
  return result.items;
}
