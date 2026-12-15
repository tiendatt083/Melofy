import {
  AdminAlbumVisibilitySchema,
  AdminArtistVisibilitySchema,
  AdminTrackVisibilitySchema,
  AdminUserRolePatchSchema,
  CreatorRequestReviewSchema,
  CreatorRequestStatusSchema,
  TrackStatusSchema,
} from '@melofy/shared';
import { type Request, type RequestHandler, Router } from 'express';
import { z } from 'zod';
import type { FeatureDeps } from '../../lib/deps.js';
import { noStore, ok, paginationSchema, toPage } from '../../lib/http.js';
import { createGuards, requireDb, requireRole, sessionOf } from '../../middleware/auth.js';
import { deleteAlbum, deleteArtist, deleteTrack } from '../creator/studio.service.js';
import { removeMedia } from '../storage/storage.service.js';
import * as admin from './admin.service.js';

const MAX_ID = 64;
const pageQuery = paginationSchema();
const trackQuery = pageQuery.extend({
  status: TrackStatusSchema.optional(),
  q: z.string().trim().max(100).optional(),
});
const requestQuery = pageQuery.extend({ status: CreatorRequestStatusSchema.default('PENDING') });

/** Mounted at `/api/v1/admin`. ADMIN only. */
export function createAdminRouter({ config, db, storage, logger }: FeatureDeps): Router {
  const router = Router();
  const guard = createGuards(config, db);
  const idOf = (req: Request): string => {
    const id = req.params.id;
    return typeof id === 'string' && id.length <= MAX_ID ? id : '';
  };

  const tracks: RequestHandler = async (req, res) => {
    const { status, q, ...page } = trackQuery.parse(req.query);
    const rows = await admin.listTracks(
      requireDb(db),
      { status, q: q || undefined },
      {
        take: page.limit + 1,
        skip: page.offset,
      },
    );
    res.json(toPage(rows, page));
  };
  const visibility: RequestHandler = async (req, res) => {
    const { status } = AdminTrackVisibilitySchema.parse(req.body ?? {});
    res.json(ok(await admin.setVisibility(requireDb(db), idOf(req), status)));
  };
  const removeTrack: RequestHandler = async (req, res) => {
    const session = sessionOf(res);
    const urls = await deleteTrack(
      requireDb(db),
      { userId: session.userId, role: 'ADMIN' },
      idOf(req),
    );
    await removeMedia(storage, urls, logger);
    res.status(204).end();
  };
  const artists: RequestHandler = async (req, res) => {
    const { status, q, ...page } = trackQuery.parse(req.query);
    const rows = await admin.listArtists(
      requireDb(db),
      { status, q: q || undefined },
      { take: page.limit + 1, skip: page.offset },
    );
    res.json(toPage(rows, page));
  };
  const artistDetail: RequestHandler = async (req, res) => {
    res.json(ok(await admin.getArtistDetail(requireDb(db), idOf(req))));
  };
  const artistVisibility: RequestHandler = async (req, res) => {
    const { status } = AdminArtistVisibilitySchema.parse(req.body ?? {});
    res.json(ok(await admin.setArtistVisibility(requireDb(db), idOf(req), status)));
  };
  const removeArtist: RequestHandler = async (req, res) => {
    const session = sessionOf(res);
    const urls = await deleteArtist(
      requireDb(db),
      { userId: session.userId, role: 'ADMIN' },
      idOf(req),
    );
    await removeMedia(storage, urls, logger);
    res.status(204).end();
  };
  const albums: RequestHandler = async (req, res) => {
    const { status, q, ...page } = trackQuery.parse(req.query);
    const rows = await admin.listAlbums(
      requireDb(db),
      { status, q: q || undefined },
      { take: page.limit + 1, skip: page.offset },
    );
    res.json(toPage(rows, page));
  };
  const albumDetail: RequestHandler = async (req, res) => {
    res.json(ok(await admin.getAlbumDetail(requireDb(db), idOf(req))));
  };
  const albumVisibility: RequestHandler = async (req, res) => {
    const { status } = AdminAlbumVisibilitySchema.parse(req.body ?? {});
    res.json(ok(await admin.setAlbumVisibility(requireDb(db), idOf(req), status)));
  };
  const removeAlbum: RequestHandler = async (req, res) => {
    const session = sessionOf(res);
    const urls = await deleteAlbum(
      requireDb(db),
      { userId: session.userId, role: 'ADMIN' },
      idOf(req),
    );
    await removeMedia(storage, urls, logger);
    res.status(204).end();
  };
  const requests: RequestHandler = async (req, res) => {
    const { status, ...page } = requestQuery.parse(req.query);
    const rows = await admin.listCreatorRequests(requireDb(db), status, {
      take: page.limit + 1,
      skip: page.offset,
    });
    res.json(toPage(rows, page));
  };
  const review =
    (decision: 'APPROVED' | 'REJECTED'): RequestHandler =>
    async (req, res) => {
      const { reviewNote } = CreatorRequestReviewSchema.parse(req.body ?? {});
      const dto = await admin.reviewCreatorRequest(
        requireDb(db),
        sessionOf(res).userId,
        idOf(req),
        decision,
        reviewNote,
      );
      res.json(ok(dto));
    };
  const users: RequestHandler = async (req, res) => {
    const page = pageQuery.parse(req.query);
    const rows = await admin.listUsers(requireDb(db), { take: page.limit + 1, skip: page.offset });
    res.json(toPage(rows, page));
  };
  const userDetail: RequestHandler = async (req, res) => {
    res.json(ok(await admin.getUserDetail(requireDb(db), idOf(req))));
  };
  const role: RequestHandler = async (req, res) => {
    const { role: next } = AdminUserRolePatchSchema.parse(req.body ?? {});
    res.json(ok(await admin.setRole(requireDb(db), sessionOf(res).userId, idOf(req), next)));
  };

  router.use(noStore, guard.session, requireRole('ADMIN'));
  router.get('/tracks', tracks);
  router.patch('/tracks/:id/visibility', guard.csrf, visibility);
  router.delete('/tracks/:id', guard.csrf, removeTrack);
  router.get('/artists', artists);
  router.get('/artists/:id', artistDetail);
  router.patch('/artists/:id/visibility', guard.csrf, artistVisibility);
  router.delete('/artists/:id', guard.csrf, removeArtist);
  router.get('/albums', albums);
  router.get('/albums/:id', albumDetail);
  router.patch('/albums/:id/visibility', guard.csrf, albumVisibility);
  router.delete('/albums/:id', guard.csrf, removeAlbum);
  router.get('/creator-requests', requests);
  router.post('/creator-requests/:id/approve', guard.csrf, review('APPROVED'));
  router.post('/creator-requests/:id/reject', guard.csrf, review('REJECTED'));
  router.get('/users', users);
  router.get('/users/:id', userDetail);
  router.patch('/users/:id/role', guard.csrf, role);
  return router;
}
