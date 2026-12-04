import type { DemoHistoryItemDto, HomeResponseDto, MusicSource } from '@melofy/shared';
import { api } from '../../../shared/services/index.js';

export async function fetchHomeCatalog(
  source: MusicSource = 'demo',
  signal?: AbortSignal,
): Promise<HomeResponseDto> {
  return api.get<HomeResponseDto>('/music/home', {
    params: { source },
    signal,
  });
}

export async function fetchRecentHomeHistory(signal?: AbortSignal): Promise<DemoHistoryItemDto[]> {
  const result = await api.getPaginated<DemoHistoryItemDto>('/history', {
    params: { limit: 4, offset: 0 },
    signal,
    skipAuthRedirect: true,
  });
  return result.items;
}
