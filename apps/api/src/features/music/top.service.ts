import type {
  ApiPaginated,
  TopArtistItemDto,
  TopItemType,
  TopTimeRange,
  TopTrackItemDto,
} from '@melofy/shared';
import type { DbClient } from '../../db/prisma.js';
import { Prisma } from '../../generated/prisma/client.js';
import { findArtistsInOrder, findTracksInOrder } from '../../repositories/catalog.repository.js';

const DAY_MS = 24 * 60 * 60 * 1000;
const WINDOW_DAYS: Record<Exclude<TopTimeRange, 'long_term'>, number> = {
  short_term: 7,
  medium_term: 30,
};

export interface TopQuery {
  type: TopItemType;
  timeRange: TopTimeRange;
  limit: number;
  offset: number;
}

interface Ranked {
  id: string;
  plays: bigint;
}

/** Signed-in plays (`playback_history`) plus Guest plays (`guest_play_events`) since `since`. */
function recentPlays(since: Date): Prisma.Sql {
  return Prisma.sql`
    SELECT track_id, COUNT(*)::bigint AS n FROM (
      SELECT track_id FROM playback_history WHERE played_at >= ${since}
      UNION ALL
      SELECT track_id FROM guest_play_events WHERE created_at >= ${since}
    ) p GROUP BY track_id`;
}

/**
 * `long_term` ranks by the stored `tracks.play_count`; the windowed ranges rank by plays inside
 * the window and break ties by the all-time count. HIDDEN tracks never enter either ranking.
 */
function rankTracks(db: DbClient, since: Date | null, take: number, skip: number) {
  if (!since) {
    return db.$queryRaw<Ranked[]>`
      SELECT t.id, t.play_count::bigint AS plays FROM tracks t
      WHERE t.status = 'PUBLISHED'
      ORDER BY t.play_count DESC, t.created_at DESC, t.id ASC
      LIMIT ${take} OFFSET ${skip}`;
  }
  return db.$queryRaw<Ranked[]>`
    WITH recent AS (${recentPlays(since)})
    SELECT t.id, COALESCE(r.n, 0)::bigint AS plays FROM tracks t
    LEFT JOIN recent r ON r.track_id = t.id
    WHERE t.status = 'PUBLISHED'
    ORDER BY plays DESC, t.play_count DESC, t.created_at DESC, t.id ASC
    LIMIT ${take} OFFSET ${skip}`;
}

function rankArtists(db: DbClient, since: Date | null, take: number, skip: number) {
  const window = since ? Prisma.sql`WITH recent AS (${recentPlays(since)})` : Prisma.empty;
  const recentJoin = since ? Prisma.sql`LEFT JOIN recent r ON r.track_id = t.id` : Prisma.empty;
  const metric = since ? Prisma.sql`COALESCE(SUM(r.n), 0)` : Prisma.sql`SUM(t.play_count)`;
  return db.$queryRaw<Ranked[]>`
    ${window}
    SELECT ta.artist_id AS id, ${metric}::bigint AS plays FROM track_artists ta
    JOIN tracks t ON t.id = ta.track_id AND t.status = 'PUBLISHED'
    JOIN artists a ON a.id = ta.artist_id AND a.status = 'PUBLISHED'
    ${recentJoin}
    GROUP BY ta.artist_id, a.name
    ORDER BY plays DESC, SUM(t.play_count) DESC, a.name ASC, ta.artist_id ASC
    LIMIT ${take} OFFSET ${skip}`;
}

export async function getTop(
  db: DbClient,
  query: TopQuery,
  now: Date = new Date(),
): Promise<ApiPaginated<TopTrackItemDto> | ApiPaginated<TopArtistItemDto>> {
  const { type, timeRange, limit, offset } = query;
  const since =
    timeRange === 'long_term' ? null : new Date(now.getTime() - WINDOW_DAYS[timeRange] * DAY_MS);
  const rank = type === 'tracks' ? rankTracks : rankArtists;
  const rows = await rank(db, since, limit + 1, offset);
  const page = rows.slice(0, limit);
  const plays = new Map(page.map((row) => [row.id, Number(row.plays)]));
  const ids = page.map((row) => row.id);
  const pagination = { limit, offset, hasMore: rows.length > limit };

  if (type === 'tracks') {
    const tracks = await findTracksInOrder(db, ids);
    const data = tracks.map((track, i): TopTrackItemDto => ({
      rank: offset + i + 1,
      timeRange,
      periodPlayCount: plays.get(track.id) ?? 0,
      track,
    }));
    return { success: true, data, pagination };
  }
  const artists = await findArtistsInOrder(db, ids);
  const data = artists.map((artist, i): TopArtistItemDto => ({
    rank: offset + i + 1,
    timeRange,
    totalPlayCount: plays.get(artist.id) ?? 0,
    artist,
  }));
  return { success: true, data, pagination };
}
