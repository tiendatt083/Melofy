import { DeleteAccountSchema } from '@melofy/shared';
import { type RequestHandler, Router } from 'express';
import { AppError } from '../../lib/app-error.js';
import type { FeatureDeps } from '../../lib/deps.js';
import { noStore, ok } from '../../lib/http.js';
import { createGuards, requireDb, sessionOf } from '../../middleware/auth.js';
import { buildAuthMe } from '../auth/auth.service.js';
import { SESSION_COOKIE, sessionCookieOptions } from '../auth/session.service.js';
import { validateCover } from '../storage/media.validation.js';
import { removeMedia } from '../storage/storage.service.js';
import { parseUpload, uploadedFile } from '../storage/upload.js';
import { assertRecentAuth, deleteAccount, updateUserAvatar } from './users.service.js';

/** Mounted at `/api/v1/users`. */
export function createUsersRouter({ config, db, storage, logger }: FeatureDeps): Router {
  const router = Router();
  const guard = createGuards(config, db);

  const me: RequestHandler = async (_req, res) => {
    res.json(ok(await buildAuthMe(requireDb(db), sessionOf(res))));
  };

  const updateAvatar: RequestHandler = async (req, res) => {
    const file = uploadedFile(req.files, 'avatar');
    if (!file) {
      throw new AppError(400, 'VALIDATION_ERROR', 'Request validation failed', [
        { path: 'avatar', message: 'Avatar image file is required' },
      ]);
    }
    const validated = validateCover(file);
    const database = requireDb(db);
    const session = sessionOf(res);
    await updateUserAvatar(database, storage, logger, session.userId, {
      buffer: file.buffer,
      ext: validated.ext,
      contentType: validated.contentType,
    });
    res.json(ok(await buildAuthMe(database, session)));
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
  router.patch(
    '/me/avatar',
    guard.session,
    guard.uploadCsrf,
    parseUpload(['avatar']),
    updateAvatar,
  );
  router.delete('/me', guard.session, guard.csrf, remove);
  return router;
}
