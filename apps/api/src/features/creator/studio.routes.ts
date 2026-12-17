import { CreatorAlbumUpsertSchema, CreatorArtistUpsertSchema } from '@melofy/shared';
import { type Request, type RequestHandler, type Response, Router } from 'express';
import { z } from 'zod';
import { AppError } from '../../lib/app-error.js';
import type { FeatureDeps } from '../../lib/deps.js';
import { noStore, ok, paginationSchema, toPage } from '../../lib/http.js';
import { createGuards, requireDb, requireRole, sessionOf } from '../../middleware/auth.js';
import { validateAudio, validateCover } from '../storage/media.validation.js';
import { parseUpload, uploadedFile } from '../storage/upload.js';
import { removeMedia } from '../storage/storage.service.js';
import * as studio from './studio.service.js';

const pageQuery = paginationSchema();
const MAX_ID = 64;

/** Multipart text fields arrive as strings; an empty optional field means "clear it". */
function blankToNull(body: unknown): Record<string, unknown> {
  const fields = { ...((body ?? {}) as Record<string, unknown>) };
  for (const key of ['bio', 'releaseDate', 'albumId']) {
    if (fields[key] === '') fields[key] = null;
  }
  return fields;
}

const trackIdsSchema = z.preprocess(
  (raw) => {
    if (typeof raw !== 'string') return raw;
    try {
      return JSON.parse(raw) as unknown;
    } catch {
      return Symbol.for('invalid-json');
    }
  },
  z
    .array(z.string().trim().min(1).max(MAX_ID))
    .max(100)
    .transform((ids) => [...new Set(ids)]),
);

const artistPatch = CreatorArtistUpsertSchema.partial();
const albumCreate = CreatorAlbumUpsertSchema.extend({
  artistId: z.string().trim().min(1).max(MAX_ID),
  trackIds: trackIdsSchema.optional(),
});
const albumPatch = CreatorAlbumUpsertSchema.partial().extend({
  trackIds: trackIdsSchema.optional(),
});
const positiveInt = z.coerce.number().int().positive();
const trackCreate = z
  .object({
    title: z.string().trim().min(1).max(120),
    albumId: z.string().trim().min(1).max(MAX_ID).nullish(),
    trackNumber: positiveInt.optional(),
    // ponytail: accepted for the contract, but the duration decoded from the file wins.
    durationMs: positiveInt.optional(),
  })
  .strict();
const trackPatch = z
  .object({
    title: z.string().trim().min(1).max(120).optional(),
    trackNumber: positiveInt.optional(),
  })
  .strict();

function missingAudio(): AppError {
  return new AppError(400, 'VALIDATION_ERROR', 'Request validation failed', [
    { path: 'audio', message: 'Audio file is required' },
  ]);
}

function noChanges(): AppError {
  return new AppError(400, 'VALIDATION_ERROR', 'Request validation failed', [
    { path: '', message: 'Provide at least one field or a cover image' },
  ]);
}

function coverOf(req: Request): studio.MediaUpload | undefined {
  const file = uploadedFile(req.files, 'cover');
  return file ? { kind: 'covers', buffer: file.buffer, ...validateCover(file) } : undefined;
}

/** Mounted at `/api/v1/creator`. CREATOR manages own rows; ADMIN cannot create or edit metadata. */
export function createStudioRouter({ config, db, storage, logger }: FeatureDeps): Router {
  const router = Router();
  const guard = createGuards(config, db);
  const media = { storage, logger };
  const actorOf = (res: Response): studio.Actor => {
    const session = sessionOf(res);
    return { userId: session.userId, role: session.role };
  };
  const idOf = (req: Request): string => {
    const id = req.params.id;
    return typeof id === 'string' && id.length <= MAX_ID ? id : '';
  };
  const page =
    (
      list: typeof studio.listArtists | typeof studio.listAlbums | typeof studio.listTracks,
    ): RequestHandler =>
    async (req, res) => {
      const query = pageQuery.parse(req.query);
      const rows = await list(requireDb(db), actorOf(res), {
        take: query.limit + 1,
        skip: query.offset,
      });
      res.json(toPage(rows as unknown[], query));
    };
  const remove =
    (fn: typeof studio.deleteArtist): RequestHandler =>
    async (req, res) => {
      const urls = await fn(requireDb(db), actorOf(res), idOf(req));
      await removeMedia(storage, urls, logger);
      res.status(204).end();
    };

  const createArtist: RequestHandler = async (req, res) => {
    const input = CreatorArtistUpsertSchema.parse(blankToNull(req.body));
    const cover = coverOf(req);
    res
      .status(201)
      .json(ok(await studio.createArtist(requireDb(db), media, actorOf(res), input, cover)));
  };
  const updateArtist: RequestHandler = async (req, res) => {
    const input = artistPatch.parse(blankToNull(req.body));
    const cover = coverOf(req);
    if (Object.keys(input).length === 0 && !cover) throw noChanges();
    res.json(
      ok(await studio.updateArtist(requireDb(db), media, actorOf(res), idOf(req), input, cover)),
    );
  };
  const createAlbum: RequestHandler = async (req, res) => {
    const input = albumCreate.parse(blankToNull(req.body));
    const cover = coverOf(req);
    res
      .status(201)
      .json(ok(await studio.createAlbum(requireDb(db), media, actorOf(res), input, cover)));
  };
  const updateAlbum: RequestHandler = async (req, res) => {
    const input = albumPatch.parse(blankToNull(req.body));
    const cover = coverOf(req);
    if (Object.keys(input).length === 0 && !cover) throw noChanges();
    res.json(
      ok(await studio.updateAlbum(requireDb(db), media, actorOf(res), idOf(req), input, cover)),
    );
  };
  const uploadTrack: RequestHandler = async (req, res) => {
    const input = trackCreate.parse(blankToNull(req.body));
    const audioFile = uploadedFile(req.files, 'audio');
    if (!audioFile) throw missingAudio();
    const { durationMs, ...audio } = await validateAudio(audioFile);
    const cover = coverOf(req);
    const track = await studio.uploadTrack(requireDb(db), media, actorOf(res), {
      title: input.title,
      albumId: input.albumId ?? null,
      trackNumber: input.trackNumber,
      durationMs,
      audio: { kind: 'audio', buffer: audioFile.buffer, ...audio },
      cover,
    });
    res.status(201).json(ok(track));
  };
  const updateTrack: RequestHandler = async (req, res) => {
    const input = trackPatch.parse(req.body ?? {});
    const cover = coverOf(req);
    if (Object.keys(input).length === 0 && !cover) throw noChanges();
    res.json(
      ok(await studio.updateTrack(requireDb(db), media, actorOf(res), idOf(req), input, cover)),
    );
  };

  const cover = parseUpload(['cover']);
  const creatorOnly = requireRole('CREATOR');
  router.use(noStore, guard.session, requireRole('CREATOR', 'ADMIN'));
  router.get('/artists', page(studio.listArtists));
  router.post('/artists', creatorOnly, guard.uploadCsrf, cover, createArtist);
  router.patch('/artists/:id', creatorOnly, guard.uploadCsrf, cover, updateArtist);
  router.delete('/artists/:id', guard.csrf, remove(studio.deleteArtist));
  router.get('/albums', page(studio.listAlbums));
  router.post('/albums', creatorOnly, guard.uploadCsrf, cover, createAlbum);
  router.patch('/albums/:id', creatorOnly, guard.uploadCsrf, cover, updateAlbum);
  router.delete('/albums/:id', guard.csrf, remove(studio.deleteAlbum));
  router.get('/tracks', creatorOnly, page(studio.listTracks));
  router.post(
    '/tracks',
    creatorOnly,
    guard.uploadCsrf,
    parseUpload(['audio', 'cover']),
    uploadTrack,
  );
  router.patch('/tracks/:id', creatorOnly, guard.uploadCsrf, cover, updateTrack);
  router.delete('/tracks/:id', guard.csrf, remove(studio.deleteTrack));
  return router;
}
