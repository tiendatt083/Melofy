import { type RequestHandler, Router } from 'express';
import { AppError } from '../../lib/app-error.js';
import type { FeatureDeps } from '../../lib/deps.js';
import { noStore, ok } from '../../lib/http.js';
import { createGuards, requireDb, sessionOf } from '../../middleware/auth.js';
import { buildAuthMe } from '../auth/auth.service.js';
import { validateCover } from '../storage/media.validation.js';
import { parseUpload, uploadedFile } from '../storage/upload.js';
import { updateUserAvatar } from './users.service.js';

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

  router.use(noStore);
  router.get('/me', guard.session, me);
  router.patch(
    '/me/avatar',
    guard.session,
    guard.uploadCsrf,
    parseUpload(['avatar']),
    updateAvatar,
  );
  return router;
}
