import { HistoryCreateSchema } from '@melofy/shared';
import { type RequestHandler, Router } from 'express';
import type { FeatureDeps } from '../../lib/deps.js';
import { noStore, ok, paginationSchema, toPage } from '../../lib/http.js';
import { createGuards, requireDb, sessionOf } from '../../middleware/auth.js';
import { listHistory, recordPlay } from './history.service.js';

const pageQuery = paginationSchema();

/** Mounted at `/api/v1/history`. Every query is scoped to the session user. */
export function createHistoryRouter({ config, db }: FeatureDeps): Router {
  const router = Router();
  const guard = createGuards(config, db);

  const list: RequestHandler = async (req, res) => {
    const page = pageQuery.parse(req.query);
    const rows = await listHistory(requireDb(db), sessionOf(res).userId, {
      take: page.limit + 1,
      skip: page.offset,
    });
    res.json(toPage(rows, page));
  };
  const create: RequestHandler = async (req, res) => {
    const input = HistoryCreateSchema.parse(req.body ?? {});
    const result = await recordPlay(requireDb(db), sessionOf(res).userId, input);
    res.status(result.created ? 201 : 200).json(ok(result.item));
  };
  const clear: RequestHandler = async (_req, res) => {
    await requireDb(db).playbackHistory.deleteMany({ where: { userId: sessionOf(res).userId } });
    res.status(204).end();
  };

  router.use(noStore, guard.session);
  router.get('/', list);
  router.post('/', guard.csrf, create);
  router.delete('/', guard.csrf, clear);
  return router;
}
