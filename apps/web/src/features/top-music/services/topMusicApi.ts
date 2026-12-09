import {
  MELOFY_LIMITS,
  type TopArtistItemDto,
  type TopItemType,
  type TopTimeRange,
  type TopTrackItemDto,
} from '@melofy/shared';
import { api, type PaginatedResult } from '../../../shared/services/index.js';

export const DEFAULT_TOP_CHARTS_LIMIT = MELOFY_LIMITS.PAGINATION_DEFAULT_LIMIT;

export interface FetchTopChartsOptions {
  timeRange?: TopTimeRange;
  limit?: number;
  offset?: number;
}

export async function fetchTopTracksPage(
  options: FetchTopChartsOptions = {},
  signal?: AbortSignal,
): Promise<PaginatedResult<TopTrackItemDto>> {
  return api.getPaginated<TopTrackItemDto>('/music/top/tracks', {
    params: {
      timeRange: options.timeRange ?? 'medium_term',
      limit: options.limit ?? DEFAULT_TOP_CHARTS_LIMIT,
      offset: options.offset ?? 0,
    },
    signal,
  });
}

export async function fetchTopArtistsPage(
  options: FetchTopChartsOptions = {},
  signal?: AbortSignal,
): Promise<PaginatedResult<TopArtistItemDto>> {
  return api.getPaginated<TopArtistItemDto>('/music/top/artists', {
    params: {
      timeRange: options.timeRange ?? 'medium_term',
      limit: options.limit ?? DEFAULT_TOP_CHARTS_LIMIT,
      offset: options.offset ?? 0,
    },
    signal,
  });
}

export type TopChartItemFor<T extends TopItemType> = T extends 'tracks'
  ? TopTrackItemDto
  : TopArtistItemDto;
