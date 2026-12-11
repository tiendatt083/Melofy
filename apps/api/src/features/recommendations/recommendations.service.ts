import type { RecommendationReason, RecommendedTrackItemDto } from '@melofy/shared';
import type { DbClient } from '../../db/prisma.js';
import { Prisma } from '../../generated/prisma/client.js';
import { findTracksInOrder, PUBLISHED } from '../../repositories/catalog.repository.js';
import { trackNotFound } from '../music/music.service.js';

/**
 * Item-based collaborative filtering on implicit feedback (docs/recommendations-spec.md).
 * Runs as plain SQL in PostgreSQL: no model, no external service, no GPU.
 */

/** A co-listened pair counts only with this many distinct users, so one user's taste never leaks. */
export const MIN_CO_USERS = 2;
/** For-you seeds: the user's strongest tracks by signal weight. */
export const MAX_SEEDS = 50;
/** For-you skips tracks the user played this recently. */
export const RECENT_EXCLUDE_DAYS = 7;
/** Replays beyond this add nothing, so one heavy listener cannot dominate a score. */
export const PLAY_WEIGHT_CAP = 3;
const LIKE_WEIGHT = 3;
const PLAYLIST_WEIGHT = 2;
const DAY_MS = 24 * 60 * 60 * 1000;
const MAX_ID_LENGTH = 64;

interface Picked {
  id: string;
  reason: RecommendationReason;
  score: number;
}

interface ScoredRow {
  id: string;
  score: number;
}

/**
 * w(user, track) = 3·liked + 2·in one of the user's playlists + min(plays, 3).
 * Guest plays are left out: a Guest session is one play, with no identity to pair tracks by.
 *
 * ponytail: recomputed per request over all signals; fine to ~10⁵ rows. Past that, move it to a
 * `track_similarity` materialized view refreshed by a scheduled job.
 */
const SIGNALS = Prisma.sql`
  SELECT user_id, track_id, SUM(w)::float8 AS w FROM (
    SELECT user_id, track_id, ${LIKE_WEIGHT}::int AS w FROM liked_tracks
    UNION ALL
    SELECT DISTINCT p.user_id, pi.track_id, ${PLAYLIST_WEIGHT}::int FROM playlist_items pi
      JOIN playlists p ON p.id = pi.playlist_id
    UNION ALL
    SELECT user_id, track_id, LEAST(COUNT(*)::int, ${PLAY_WEIGHT_CAP}::int) FROM playback_history
      GROUP BY user_id, track_id
  ) s GROUP BY user_id, track_id`;

/** Cosine similarity of the seed track against every co-listened PUBLISHED track. */
function coListenedWith(db: DbClient, trackId: string, limit: number): Promise<ScoredRow[]> {
  return db.$queryRaw<ScoredRow[]>`
    WITH ut AS (${SIGNALS}),
    norm AS (SELECT track_id, SQRT(SUM(w * w)) AS n FROM ut GROUP BY track_id)
    SELECT b.track_id AS id, LEAST(SUM(a.w * b.w) / (na.n * nb.n), 1)::float8 AS score
    FROM ut a
    JOIN ut b ON b.user_id = a.user_id AND b.track_id <> a.track_id
    JOIN norm na ON na.track_id = a.track_id
    JOIN norm nb ON nb.track_id = b.track_id
    JOIN tracks t ON t.id = b.track_id AND t.status = 'PUBLISHED'
    WHERE a.track_id = ${trackId}
    GROUP BY b.track_id, na.n, nb.n
    HAVING COUNT(DISTINCT a.user_id) >= ${MIN_CO_USERS}
    ORDER BY score DESC, b.track_id ASC
    LIMIT ${limit}`;
}

/** Tracks the user liked, has in a playlist, or played since `since`. */
function userTracks(userId: string, since: Date): Prisma.Sql {
  return Prisma.sql`
    SELECT track_id FROM liked_tracks WHERE user_id = ${userId}::uuid
    UNION
    SELECT pi.track_id FROM playlist_items pi JOIN playlists p ON p.id = pi.playlist_id
      WHERE p.user_id = ${userId}::uuid
    UNION
    SELECT track_id FROM playback_history WHERE user_id = ${userId}::uuid AND played_at >= ${since}`;
}

/**
 * score(j) = Σ w(u,i)·sim(i,j) / Σ w(u,i) over the user's seeds i: a weighted mean of cosines,
 * so it stays in 0–1. The requesting user does not count toward MIN_CO_USERS.
 */
function coListenedForUser(
  db: DbClient,
  userId: string,
  since: Date,
  limit: number,
): Promise<ScoredRow[]> {
  return db.$queryRaw<ScoredRow[]>`
    WITH ut AS (${SIGNALS}),
    norm AS (SELECT track_id, SQRT(SUM(w * w)) AS n FROM ut GROUP BY track_id),
    seeds AS (
      SELECT track_id, w FROM ut WHERE user_id = ${userId}::uuid
      ORDER BY w DESC, track_id ASC LIMIT ${MAX_SEEDS}
    ),
    sims AS (
      SELECT s.track_id AS seed, b.track_id AS cand, SUM(a.w * b.w) / (na.n * nb.n) AS sim
      FROM seeds s
      JOIN ut a ON a.track_id = s.track_id
      JOIN ut b ON b.user_id = a.user_id AND b.track_id <> a.track_id
      JOIN norm na ON na.track_id = a.track_id
      JOIN norm nb ON nb.track_id = b.track_id
      GROUP BY s.track_id, b.track_id, na.n, nb.n
      HAVING COUNT(DISTINCT a.user_id) FILTER (WHERE a.user_id <> ${userId}::uuid)
        >= ${MIN_CO_USERS}
    )
    SELECT x.cand AS id,
           LEAST(SUM(s.w * x.sim) / (SELECT SUM(w) FROM seeds), 1)::float8 AS score
    FROM sims x
    JOIN seeds s ON s.track_id = x.seed
    JOIN tracks t ON t.id = x.cand AND t.status = 'PUBLISHED'
    WHERE x.cand NOT IN (${userTracks(userId, since)})
    GROUP BY x.cand
    ORDER BY score DESC, x.cand ASC
    LIMIT ${limit}`;
}

type IdQuery = (exclude: string[], take: number) => Promise<{ id: string }[]>;

/** Appends fallback ids with `reason` (score 0) until `limit`, skipping ids already picked. */
async function fill(
  picked: Picked[],
  limit: number,
  reason: RecommendationReason,
  query: IdQuery,
): Promise<Picked[]> {
  const take = limit - picked.length;
  if (take <= 0) return picked;
  const rows = await query(
    picked.map((p) => p.id),
    take,
  );
  return [...picked, ...rows.map((row) => ({ id: row.id, reason, score: 0 }))];
}

const BY_POPULARITY = [
  { playCount: 'desc' },
  { createdAt: 'desc' },
  { id: 'asc' },
] satisfies Prisma.TrackOrderByWithRelationInput[];

/** PUBLISHED tracks matching `where`, most played first, excluding `skip` ids. */
function popularIds(db: DbClient, where: Prisma.TrackWhereInput, skip: string[]): IdQuery {
  return (exclude, take) =>
    db.track.findMany({
      where: { ...PUBLISHED, ...where, id: { notIn: [...skip, ...exclude] } },
      orderBy: BY_POPULARITY,
      take,
      select: { id: true },
    });
}

const byArtists = (artistIds: string[]): Prisma.TrackWhereInput => ({
  artists: { some: { artistId: { in: artistIds } } },
});

async function hydrate(db: DbClient, picked: Picked[]): Promise<RecommendedTrackItemDto[]> {
  const tracks = await findTracksInOrder(
    db,
    picked.map((p) => p.id),
  );
  const byId = new Map(tracks.map((track) => [track.id, track]));
  return picked.flatMap(({ id, reason, score }) => {
    const track = byId.get(id);
    return track ? [{ track, reason, score }] : [];
  });
}

const coListened = (rows: ScoredRow[]): Picked[] =>
  rows.map((row) => ({ id: row.id, reason: 'co_listened', score: row.score }));

/** `GET /music/tracks/:id/similar`. A missing or HIDDEN seed is 404 for every role. */
export async function similarTracks(
  db: DbClient,
  trackId: string,
  limit: number,
): Promise<RecommendedTrackItemDto[]> {
  const seed =
    trackId.length > 0 && trackId.length <= MAX_ID_LENGTH
      ? await db.track.findFirst({
          where: { id: trackId, ...PUBLISHED },
          select: { id: true, albumId: true, artists: { select: { artistId: true } } },
        })
      : null;
  if (!seed) throw trackNotFound();
  const artistIds = seed.artists.map((a) => a.artistId);

  let picked = coListened(await coListenedWith(db, seed.id, limit));
  picked = await fill(picked, limit, 'same_album', (exclude, take) =>
    db.track.findMany({
      where: { ...PUBLISHED, albumId: seed.albumId, id: { notIn: [seed.id, ...exclude] } },
      orderBy: [{ trackNumber: 'asc' }, { id: 'asc' }],
      take,
      select: { id: true },
    }),
  );
  picked = await fill(
    picked,
    limit,
    'same_artist',
    popularIds(db, byArtists(artistIds), [seed.id]),
  );
  picked = await fill(picked, limit, 'popular', popularIds(db, {}, [seed.id]));
  return hydrate(db, picked);
}

/**
 * `GET /recommendations/for-you`. Never returns a track the user liked, has in a playlist or
 * played in the last RECENT_EXCLUDE_DAYS, even if that leaves the list shorter than `limit`.
 */
export async function forYou(
  db: DbClient,
  userId: string,
  limit: number,
  now: Date = new Date(),
): Promise<RecommendedTrackItemDto[]> {
  const since = new Date(now.getTime() - RECENT_EXCLUDE_DAYS * DAY_MS);
  const [excludedRows, seedRows] = await Promise.all([
    db.$queryRaw<{ track_id: string }[]>`${userTracks(userId, since)}`,
    db.$queryRaw<{ track_id: string }[]>`${userTracks(userId, new Date(0))}`,
  ]);
  const excluded = excludedRows.map((row) => row.track_id);
  const seedIds = seedRows.map((row) => row.track_id);

  let picked = coListened(await coListenedForUser(db, userId, since, limit));
  if (seedIds.length > 0) {
    const credits = await db.trackArtist.findMany({
      where: { trackId: { in: seedIds } },
      select: { artistId: true },
      distinct: ['artistId'],
    });
    const artistIds = credits.map((c) => c.artistId);
    picked = await fill(
      picked,
      limit,
      'same_artist',
      popularIds(db, byArtists(artistIds), excluded),
    );
  }
  picked = await fill(picked, limit, 'popular', popularIds(db, {}, excluded));
  return hydrate(db, picked);
}
