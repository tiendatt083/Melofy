import type { LikedTrackEntryDto } from '@melofy/shared';
import { type RequestHandler, Router } from 'express';
import type { FeatureDeps } from '../../lib/deps.js';
import { AppError } from '../../lib/app-error.js';
import { noStore, ok, paginationSchema, toPage } from '../../lib/http.js';
import { createGuards, requireDb, sessionOf } from '../../middleware/auth.js';
import { PUBLISHED, toTrackDto, trackInclude } from '../../repositories/catalog.repository.js';
import * as libraryService from './library.service.js';

const pageQuery = paginationSchema();
const MAX_TRACK_ID = 64;

function paramId(value: unknown): string {
  return typeof value === 'string' ? value : '';
}

/** Mounted at `/api/v1/library`. Every query is scoped to the session user. */
export function createLibraryRouter({ config, db }: FeatureDeps): Router {
  const router = Router();
  const guard = createGuards(config, db);

  const list: RequestHandler = async (req, res) => {
    const page = pageQuery.parse(req.query);
    const rows = await requireDb(db).likedTrack.findMany({
      where: { userId: sessionOf(res).userId, track: PUBLISHED },
      include: { track: { include: trackInclude } },
      orderBy: [{ likedAt: 'desc' }, { id: 'desc' }],
      take: page.limit + 1,
      skip: page.offset,
    });
    const entries = rows.map((row): LikedTrackEntryDto => ({
      id: row.id,
      likedAt: row.likedAt.toISOString(),
      track: toTrackDto(row.track),
    }));
    res.json(toPage(entries, page));
  };

  const status: RequestHandler = async (req, res) => {
    const trackId = paramId(req.params.trackId);
    const count = await requireDb(db).likedTrack.count({
      where: { userId: sessionOf(res).userId, trackId, track: PUBLISHED },
    });
    res.json(ok({ liked: count > 0 }));
  };

  const like: RequestHandler = async (req, res) => {
    const database = requireDb(db);
    const userId = sessionOf(res).userId;
    const trackId = paramId(req.params.trackId);
    const track =
      trackId.length <= MAX_TRACK_ID
        ? await database.track.findFirst({
            where: { id: trackId, ...PUBLISHED },
            select: { id: true },
          })
        : null;
    if (!track) {
      throw new AppError(422, 'INVALID_TRACK', 'Unknown or unavailable track identifier');
    }
    // Idempotent under concurrency: ON CONFLICT DO NOTHING, then read the surviving row.
    await database.likedTrack.createMany({ data: [{ userId, trackId }], skipDuplicates: true });
    const row = await database.likedTrack.findUniqueOrThrow({
      where: { userId_trackId: { userId, trackId } },
    });
    res.json(ok({ liked: true, trackId, likedAt: row.likedAt.toISOString() }));
  };

  const unlike: RequestHandler = async (req, res) => {
    await requireDb(db).likedTrack.deleteMany({
      where: { userId: sessionOf(res).userId, trackId: paramId(req.params.trackId) },
    });
    res.status(204).end();
  };

  const listFollowing: RequestHandler = async (req, res) => {
    const page = pageQuery.parse(req.query);
    res.json(await libraryService.listFollowedArtists(requireDb(db), sessionOf(res).userId, page));
  };

  const followStatus: RequestHandler = async (req, res) => {
    const state = await libraryService.getArtistFollowState(
      requireDb(db),
      sessionOf(res).userId,
      paramId(req.params.artistId),
    );
    res.json(ok(state));
  };

  const follow: RequestHandler = async (req, res) => {
    const state = await libraryService.followArtist(
      requireDb(db),
      sessionOf(res).userId,
      paramId(req.params.artistId),
    );
    res.json(ok(state));
  };

  const unfollow: RequestHandler = async (req, res) => {
    const state = await libraryService.unfollowArtist(
      requireDb(db),
      sessionOf(res).userId,
      paramId(req.params.artistId),
    );
    res.json(ok(state));
  };

  router.use(noStore, guard.session);
  router.get('/liked', list);
  router.get('/liked/tracks/:trackId', status);
  router.put('/liked/tracks/:trackId', guard.csrf, like);
  router.delete('/liked/tracks/:trackId', guard.csrf, unlike);
  router.get('/following', listFollowing);
  router.get('/following/artists/:artistId', followStatus);
  router.put('/following/artists/:artistId', guard.csrf, follow);
  router.delete('/following/artists/:artistId', guard.csrf, unfollow);
  return router;
}
