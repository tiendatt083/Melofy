import type { SearchResponseDto, SearchType } from '@melofy/shared';
import { api } from '../../../shared/services/index.js';

export const DEFAULT_SEARCH_PAGE_LIMIT = 10;

export interface SearchCatalogParams {
  q: string;
  type: SearchType;
  limit?: number;
  offset?: number;
  tracksOffset?: number;
  artistsOffset?: number;
  albumsOffset?: number;
}

/** Calls `GET /api/v1/music/search` with validated query params and optional `AbortSignal`. */
export async function searchCatalog(
  params: SearchCatalogParams,
  signal?: AbortSignal,
): Promise<SearchResponseDto> {
  const limit = params.limit ?? DEFAULT_SEARCH_PAGE_LIMIT;

  return api.get<SearchResponseDto>('/music/search', {
    signal,
    params: {
      q: params.q.trim(),
      type: params.type,
      limit,
      offset: params.offset ?? 0,
      ...(params.tracksOffset !== undefined ? { tracksOffset: params.tracksOffset } : {}),
      ...(params.artistsOffset !== undefined ? { artistsOffset: params.artistsOffset } : {}),
      ...(params.albumsOffset !== undefined ? { albumsOffset: params.albumsOffset } : {}),
    },
  });
}
