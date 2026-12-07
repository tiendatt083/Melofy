import type { HomeResponseDto, PlaybackHistoryItemDto } from '@melofy/shared';
import { api } from '../../../shared/services/index.js';

export async function fetchHomeCatalog(signal?: AbortSignal): Promise<HomeResponseDto> {
  return api.get<HomeResponseDto>('/music/home', {
    signal,
  });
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
