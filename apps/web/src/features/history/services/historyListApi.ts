import { MELOFY_LIMITS, type PlaybackHistoryItemDto } from '@melofy/shared';
import { api, type PaginatedResult } from '../../../shared/services/index.js';

export const DEFAULT_HISTORY_PAGE_LIMIT = MELOFY_LIMITS.PAGINATION_DEFAULT_LIMIT;

export interface FetchHistoryOptions {
  limit?: number;
  offset?: number;
}

export async function fetchHistoryPage(
  options: FetchHistoryOptions = {},
  signal?: AbortSignal,
): Promise<PaginatedResult<PlaybackHistoryItemDto>> {
  const limit = options.limit ?? DEFAULT_HISTORY_PAGE_LIMIT;
  const offset = options.offset ?? 0;

  return api.getPaginated<PlaybackHistoryItemDto>('/history', {
    params: { limit, offset },
    signal,
  });
}

export async function clearPlaybackHistory(signal?: AbortSignal): Promise<void> {
  await api.delete<void>('/history', { signal });
}
