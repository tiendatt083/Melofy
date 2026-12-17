import type { TrackDto } from '@melofy/shared';
import { api } from '../../../shared/services/index.js';
import { fetchHomeCatalog } from '../../home/services/homeApi.js';
import { fetchSimilarTracks } from '../../recommendations/services/recommendationsApi.js';

const CATALOG_POOL_TTL_MS = 60_000;

interface CachedPool {
  tracks: TrackDto[];
  fetchedAt: number;
}

let cachedPool: CachedPool | null = null;

export function resetAutoplayCatalogCache(): void {
  cachedPool = null;
}

function isPlayablePublicTrack(track: TrackDto): boolean {
  return track.status === 'PUBLISHED' && Boolean(track.audioUrl);
}

function deduplicateTracks(tracks: readonly TrackDto[]): TrackDto[] {
  const seen = new Set<string>();
  const unique: TrackDto[] = [];
  for (const track of tracks) {
    if (!isPlayablePublicTrack(track) || seen.has(track.id)) {
      continue;
    }
    seen.add(track.id);
    unique.push(track);
  }
  return unique;
}

async function loadPublicCatalogPool(signal?: AbortSignal): Promise<TrackDto[]> {
  const now = Date.now();
  if (
    cachedPool &&
    cachedPool.tracks.length > 0 &&
    now - cachedPool.fetchedAt < CATALOG_POOL_TTL_MS
  ) {
    return cachedPool.tracks;
  }

  const collected: TrackDto[] = [];

  try {
    const topPage = await api.getPaginated<TrackDto>('/music/top/tracks', {
      params: { timeRange: 'long_term', limit: 50, offset: 0 },
      signal,
      skipAuthRedirect: true,
    });
    collected.push(...topPage.items);
  } catch {
    // Continue to home catalog fallback cleanly
  }

  if (collected.length < 15 && !signal?.aborted) {
    try {
      const home = await fetchHomeCatalog(signal);
      collected.push(...home.sections.freshPicks);
    } catch {
      // Ignore network fallback failure cleanly
    }
  }

  const unique = deduplicateTracks(collected);
  if (unique.length > 0) {
    cachedPool = { tracks: unique, fetchedAt: now };
  }
  return unique;
}

export interface PickRandomNextTrackOptions {
  currentTrack: TrackDto;
  queueTrackIds: ReadonlySet<string>;
  recentAutoplayIds: ReadonlySet<string>;
  signal?: AbortSignal;
  random?: () => number;
}

/**
 * Picks a random playable track when the queue reaches its end.
 * Prefers similar tracks not in the current queue or recent autoplay history,
 * then falls back smoothly to the public catalog pool.
 */
export async function pickRandomNextTrack({
  currentTrack,
  queueTrackIds,
  recentAutoplayIds,
  signal,
  random = Math.random,
}: PickRandomNextTrackOptions): Promise<TrackDto | null> {
  const [similarResult, catalogPool] = await Promise.all([
    fetchSimilarTracks(currentTrack.id, signal)
      .then((items) => items.map((item) => item.track))
      .catch(() => [] as TrackDto[]),
    loadPublicCatalogPool(signal),
  ]);

  if (signal?.aborted) {
    return null;
  }

  const similarPlayable = deduplicateTracks(similarResult).filter(
    (track) => track.id !== currentTrack.id,
  );
  const catalogPlayable = deduplicateTracks(catalogPool).filter(
    (track) => track.id !== currentTrack.id,
  );

  // 1. Fresh similar tracks not queued or recently autoplayed
  const freshSimilar = similarPlayable.filter(
    (track) => !queueTrackIds.has(track.id) && !recentAutoplayIds.has(track.id),
  );
  // 2. Fresh catalog tracks not queued or recently autoplayed
  const freshCatalog = catalogPlayable.filter(
    (track) => !queueTrackIds.has(track.id) && !recentAutoplayIds.has(track.id),
  );
  // 3. Any combined track not currently in the queue
  const combined = deduplicateTracks([...similarPlayable, ...catalogPlayable]);
  const unqueuedPool = combined.filter((track) => !queueTrackIds.has(track.id));
  // 4. Final fallback: any playable track different from the active track
  const candidates =
    freshSimilar.length > 0
      ? freshSimilar
      : freshCatalog.length > 0
        ? freshCatalog
        : unqueuedPool.length > 0
          ? unqueuedPool
          : combined;

  if (candidates.length === 0) {
    return null;
  }

  const index = Math.min(
    candidates.length - 1,
    Math.max(0, Math.floor(random() * candidates.length)),
  );
  return candidates[index] ?? null;
}
