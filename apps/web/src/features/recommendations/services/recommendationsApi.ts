import type { RecommendedTrackItemDto } from '@melofy/shared';
import { api } from '../../../shared/services/index.js';

/** Keyed by the seed track id, so it plugs straight into `useRecommendations`. */
export async function fetchSimilarTracks(
  trackId: string,
  signal?: AbortSignal,
): Promise<RecommendedTrackItemDto[]> {
  return api.get<RecommendedTrackItemDto[]>(
    `/music/tracks/${encodeURIComponent(trackId)}/similar`,
    { signal },
  );
}

/** USER+ only. A 401 must not bounce the user to /login: the section just hides. */
export async function fetchForYou(
  _key: string,
  signal?: AbortSignal,
): Promise<RecommendedTrackItemDto[]> {
  return api.get<RecommendedTrackItemDto[]>('/recommendations/for-you', {
    signal,
    skipAuthRedirect: true,
  });
}
