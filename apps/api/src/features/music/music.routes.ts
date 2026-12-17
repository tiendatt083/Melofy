import {
  GuestPlayEventSchema,
  MELOFY_LIMITS,
  RecommendationsQuerySchema,
  SearchTypeSchema,
  TopItemTypeSchema,
  TopTimeRangeSchema,
} from '@melofy/shared';
import { type RequestHandler, Router } from 'express';
import { z } from 'zod';
import type { Database } from '../../db/prisma.js';
import { ok, paginationSchema } from '../../lib/http.js';
import { rateLimit } from '../../lib/rate-limit.js';
import { databaseUnavailable, optionalSession } from '../../middleware/auth.js';
import { similarTracks } from '../recommendations/recommendations.service.js';
import * as music from './music.service.js';
import { getTop } from './top.service.js';

const MINUTE = 60_000;
export const PLAY_RATE_LIMIT_PER_MINUTE = 60;
export const SEARCH_RATE_LIMIT_PER_MINUTE = 120;
export const RECOMMENDATION_RATE_LIMIT_PER_MINUTE = 120;
const SEARCH_DEFAULT_LIMIT = 10;

const pageQuery = paginationSchema();
const directoryQuery = pageQuery.extend({
  q: z.string().trim().max(MELOFY_LIMITS.SEARCH_MAX_CHARS).optional(),
});
const groupOffset = z.coerce.number().int().min(0).max(10_000).optional();
const searchQuery = z.object({
  q: z.string().trim().min(MELOFY_LIMITS.SEARCH_MIN_CHARS).max(MELOFY_LIMITS.SEARCH_MAX_CHARS),
  type: SearchTypeSchema.default('all'),
  limit: z.coerce
    .number()
    .int()
    .min(1)
    .max(MELOFY_LIMITS.PAGINATION_MAX_LIMIT)
    .default(SEARCH_DEFAULT_LIMIT),
  offset: z.coerce.number().int().min(0).max(10_000).default(0),
  tracksOffset: groupOffset,
  artistsOffset: groupOffset,
  albumsOffset: groupOffset,
});

const topQuery = paginationSchema(MELOFY_LIMITS.TOP_ITEMS_MAX_LIMIT).extend({
  timeRange: TopTimeRangeSchema.default('medium_term'),
});

/** Mounted at `/api/v1/music`. Public: Guest and every signed-in role. */
export function createMusicRouter(db: Database | null): Router {
  const router = Router();
  const requireDb = (): Database => {
    if (!db) throw databaseUnavailable();
    return db;
  };
  const id = (value: unknown): string => (typeof value === 'string' ? value : '');

  const home: RequestHandler = async (_req, res) => {
    res.json(ok(await music.getHome(requireDb())));
  };
  const track: RequestHandler = async (req, res) => {
    res.json(ok(await music.getTrack(requireDb(), id(req.params.id), res.locals.auth)));
  };
  const play: RequestHandler = async (req, res) => {
    const { playbackSessionId } = GuestPlayEventSchema.parse(req.body ?? {});
    const result = await music.recordGuestPlay(
      requireDb(),
      id(req.params.id),
      playbackSessionId,
      music.hashIp(req.ip),
    );
    res.status(result.counted ? 201 : 200).json(ok(result));
  };
  const similar: RequestHandler = async (req, res) => {
    const { limit } = RecommendationsQuerySchema.parse(req.query);
    res.json(ok(await similarTracks(requireDb(), id(req.params.id), limit)));
  };
  const searchCatalog: RequestHandler = async (req, res) => {
    res.json(ok(await music.search(requireDb(), searchQuery.parse(req.query))));
  };
  const albums: RequestHandler = async (req, res) => {
    const { q, ...page } = directoryQuery.parse(req.query);
    res.json(await music.listPublicAlbums(requireDb(), page, q));
  };
  const artists: RequestHandler = async (req, res) => {
    const { q, ...page } = directoryQuery.parse(req.query);
    res.json(await music.listPublicArtists(requireDb(), page, q));
  };
  const artist: RequestHandler = async (req, res) => {
    res.json(ok(await music.getArtist(requireDb(), id(req.params.id))));
  };
  const artistAlbums: RequestHandler = async (req, res) => {
    res.json(
      await music.listArtistAlbums(requireDb(), id(req.params.id), pageQuery.parse(req.query)),
    );
  };
  const artistTracks: RequestHandler = async (req, res) => {
    res.json(
      await music.listArtistTracks(requireDb(), id(req.params.id), pageQuery.parse(req.query)),
    );
  };
  const album: RequestHandler = async (req, res) => {
    res.json(ok(await music.getAlbum(requireDb(), id(req.params.id))));
  };
  const albumTracks: RequestHandler = async (req, res) => {
    res.json(
      await music.listAlbumTracks(requireDb(), id(req.params.id), pageQuery.parse(req.query)),
    );
  };

  const top: RequestHandler = async (req, res) => {
    const type = TopItemTypeSchema.parse(req.params.type);
    res.json(await getTop(requireDb(), { type, ...topQuery.parse(req.query) }));
  };

  router.get('/home', home);
  router.get('/top/:type', top);
  router.get(
    '/search',
    rateLimit({ windowMs: MINUTE, max: SEARCH_RATE_LIMIT_PER_MINUTE }),
    searchCatalog,
  );
  router.get('/tracks/:id', optionalSession(db), track);
  router.get(
    '/tracks/:id/similar',
    rateLimit({ windowMs: MINUTE, max: RECOMMENDATION_RATE_LIMIT_PER_MINUTE }),
    similar,
  );
  router.post(
    '/tracks/:id/play',
    rateLimit({ windowMs: MINUTE, max: PLAY_RATE_LIMIT_PER_MINUTE }),
    play,
  );
  router.get('/artists', artists);
  router.get('/artists/:id', artist);
  router.get('/artists/:id/albums', artistAlbums);
  router.get('/artists/:id/tracks', artistTracks);
  router.get('/albums', albums);
  router.get('/albums/:id', album);
  router.get('/albums/:id/tracks', albumTracks);
  return router;
}
