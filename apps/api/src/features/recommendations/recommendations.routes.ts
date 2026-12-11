import { RecommendationsQuerySchema } from '@melofy/shared';
import { type RequestHandler, Router } from 'express';
import type { FeatureDeps } from '../../lib/deps.js';
import { noStore, ok } from '../../lib/http.js';
import { createGuards, requireDb, sessionOf } from '../../middleware/auth.js';
import { forYou } from './recommendations.service.js';

/** Mounted at `/api/v1/recommendations`. USER+ only; results are personal, so never cached. */
export function createRecommendationsRouter({ config, db }: FeatureDeps): Router {
  const router = Router();
  const guard = createGuards(config, db);

  const personal: RequestHandler = async (req, res) => {
    const { limit } = RecommendationsQuerySchema.parse(req.query);
    res.json(ok(await forYou(requireDb(db), sessionOf(res).userId, limit)));
  };

  router.use(noStore, guard.session);
  router.get('/for-you', personal);
  return router;
}
