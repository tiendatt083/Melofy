import {
  PlaylistAddTrackSchema,
  PlaylistCreateSchema,
  PlaylistPatchSchema,
  PlaylistReorderSchema,
} from '@melofy/shared';
import { type RequestHandler, Router } from 'express';
import { z } from 'zod';
import type { FeatureDeps } from '../../lib/deps.js';
import { noStore, ok, paginationSchema, toPage } from '../../lib/http.js';
import { createGuards, requireDb, sessionOf } from '../../middleware/auth.js';
import { findPlaylistSummaries } from '../../repositories/playlist.repository.js';
import * as playlists from './playlists.service.js';

const pageQuery = paginationSchema();
const version = z.coerce.number().int().min(0);
const deleteQuery = z.object({ version: version.optional() });
const removeItemQuery = z.object({ version });

/** Mounted at `/api/v1/playlists`. Every query is scoped to the session user. */
export function createPlaylistsRouter({ config, db }: FeatureDeps): Router {
  const router = Router();
  const guard = createGuards(config, db);
  const param = (value: unknown): string => (typeof value === 'string' ? value : '');

  const list: RequestHandler = async (req, res) => {
    const page = pageQuery.parse(req.query);
    const rows = await findPlaylistSummaries(requireDb(db), sessionOf(res).userId, {
      take: page.limit + 1,
      skip: page.offset,
    });
    res.json(toPage(rows, page));
  };
  const create: RequestHandler = async (req, res) => {
    const input = PlaylistCreateSchema.parse(req.body ?? {});
    res
      .status(201)
      .json(ok(await playlists.createPlaylist(requireDb(db), sessionOf(res).userId, input)));
  };
  const detail: RequestHandler = async (req, res) => {
    res.json(
      ok(await playlists.getPlaylist(requireDb(db), sessionOf(res).userId, param(req.params.id))),
    );
  };
  const update: RequestHandler = async (req, res) => {
    const input = PlaylistPatchSchema.parse(req.body ?? {});
    const detail = await playlists.updatePlaylist(
      requireDb(db),
      sessionOf(res).userId,
      param(req.params.id),
      input,
    );
    res.json(ok(detail));
  };
  const remove: RequestHandler = async (req, res) => {
    const query = deleteQuery.parse(req.query);
    await playlists.deletePlaylist(
      requireDb(db),
      sessionOf(res).userId,
      param(req.params.id),
      query.version,
    );
    res.status(204).end();
  };
  const addTrack: RequestHandler = async (req, res) => {
    const input = PlaylistAddTrackSchema.parse(req.body ?? {});
    const detail = await playlists.addTrack(
      requireDb(db),
      sessionOf(res).userId,
      param(req.params.id),
      input,
    );
    res.status(201).json(ok(detail));
  };
  const removeItem: RequestHandler = async (req, res) => {
    const query = removeItemQuery.parse(req.query);
    const next = await playlists.removeItem(
      requireDb(db),
      sessionOf(res).userId,
      param(req.params.id),
      param(req.params.itemId),
      query.version,
    );
    res.setHeader('X-Playlist-Version', String(next));
    res.status(204).end();
  };
  const reorder: RequestHandler = async (req, res) => {
    const input = PlaylistReorderSchema.parse(req.body ?? {});
    const detail = await playlists.reorder(
      requireDb(db),
      sessionOf(res).userId,
      param(req.params.id),
      input,
    );
    res.json(ok(detail));
  };

  router.use(noStore, guard.session);
  router.get('/', list);
  router.post('/', guard.csrf, create);
  router.get('/:id', detail);
  router.patch('/:id', guard.csrf, update);
  router.delete('/:id', guard.csrf, remove);
  router.post('/:id/tracks', guard.csrf, addTrack);
  router.patch('/:id/tracks/reorder', guard.csrf, reorder);
  router.delete('/:id/tracks/:itemId', guard.csrf, removeItem);
  return router;
}
