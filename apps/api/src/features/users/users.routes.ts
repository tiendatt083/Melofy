import { DeleteAccountSchema } from '@melofy/shared';
import { type RequestHandler, Router } from 'express';
import type { FeatureDeps } from '../../lib/deps.js';
import { noStore, ok } from '../../lib/http.js';
import { createGuards, requireDb, sessionOf } from '../../middleware/auth.js';
import { buildAuthMe } from '../auth/auth.service.js';
import { SESSION_COOKIE, sessionCookieOptions } from '../auth/session.service.js';
import { removeMedia } from '../storage/storage.service.js';
import { assertRecentAuth, deleteAccount } from './users.service.js';

/** Mounted at `/api/v1/users`. */
export function createUsersRouter({ config, db, storage, logger }: FeatureDeps): Router {
  const router = Router();
  const guard = createGuards(config, db);

  const me: RequestHandler = async (_req, res) => {
    res.json(ok(await buildAuthMe(requireDb(db), sessionOf(res))));
  };

  const remove: RequestHandler = async (req, res) => {
    DeleteAccountSchema.parse(req.body ?? {});
    const session = sessionOf(res);
    assertRecentAuth(session);
    const mediaUrls = await deleteAccount(requireDb(db), session.userId);
    await removeMedia(storage, mediaUrls, logger);
    res.clearCookie(SESSION_COOKIE, sessionCookieOptions(config.NODE_ENV === 'production'));
    res.status(204).end();
  };

  router.use(noStore);
  router.get('/me', guard.session, me);
  router.delete('/me', guard.session, guard.csrf, remove);
  return router;
}
